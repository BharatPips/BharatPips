import { NextRequest, NextResponse } from 'next/server';
import { MAX_SL_STRIKES, SETTLEMENT_LOCK_SECONDS, SL_GRACE_SECONDS } from '@/lib/vip-battle/types';

export const dynamic = 'force-dynamic';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return {
    url,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
  };
}

function calcFloatingInr(side: string, entry: number, mark: number, lot: number, leverage: number): number {
  const diff = side === 'SELL' ? entry - mark : mark - entry;
  const scale = Math.max(1, leverage) * 10;
  return Number((diff * lot * scale).toFixed(2));
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const battleId = String(body.battleId ?? '').trim();
  const action = String(body.action ?? 'TICK').toUpperCase();
  const marks = (body.marks && typeof body.marks === 'object' ? body.marks : {}) as Record<string, number>;

  if (!battleId) {
    return NextResponse.json({ ok: false, error: 'battleId is required.' }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });
  }

  const [bRes, pRes, tRes] = await Promise.all([
    fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, { headers: sb.headers, cache: 'no-store' }),
    fetch(`${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}`, { headers: sb.headers, cache: 'no-store' }),
    fetch(`${sb.url}/rest/v1/vip_trades?battle_id=eq.${encodeURIComponent(battleId)}&status=eq.OPEN`, {
      headers: sb.headers,
      cache: 'no-store',
    }),
  ]);

  const battles = bRes.ok ? await bRes.json() : [];
  const battle = battles?.[0];
  if (!battle) {
    return NextResponse.json({ ok: false, error: 'Battle not found.' }, { status: 404 });
  }

  const participants = pRes.ok ? await pRes.json() : [];
  const openTrades = tRes.ok ? await tRes.json() : [];
  const nowIso = new Date().toISOString();

  // 1) Multi-round elimination & carry-forward on ROUND_CUT
  if (action === 'ROUND_CUT') {
    const keepTopN = Math.max(1, Number(body.keepTopN ?? 3));
    const currentRound = Number(battle.current_round ?? 1);
    const totalRounds = Number(battle.total_rounds ?? 1);
    const traders = participants
      .filter((p: Record<string, unknown>) => p.role === 'TRADER' && !p.breached)
      .sort((a: Record<string, unknown>, b: Record<string, unknown>) => Number(b.equity_inr ?? 0) - Number(a.equity_inr ?? 0));

    const eliminatedIds = traders.slice(keepTopN).map((p: Record<string, unknown>) => String(p.user_id));
    for (const uid of eliminatedIds) {
      await fetch(
        `${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(uid)}`,
        {
          method: 'PATCH',
          headers: { ...sb.headers, Prefer: 'return=minimal' },
          body: JSON.stringify({ eliminated_round: currentRound, updated_at: nowIso }),
        }
      );
    }

    const nextRound = Math.min(totalRounds, currentRound + 1);
    await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
      method: 'PATCH',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({
        current_round: nextRound,
        status: currentRound >= totalRounds ? 'ENDED' : 'LIVE',
        updated_at: nowIso,
      }),
    });

    return NextResponse.json({ ok: true, action: 'ROUND_CUT', eliminatedIds, nextRound });
  }

  // 2) Live floating P&L + SL/TP auto-close + equity snapshot
  const floatingByUser: Record<string, number> = {};
  const openCountByUser: Record<string, number> = {};
  let closedAutoCount = 0;

  for (const tr of openTrades as Array<Record<string, unknown>>) {
    const uid = String(tr.user_id);
    const sym = String(tr.symbol ?? 'BTCUSDT').toUpperCase();
    const side = String(tr.side ?? 'BUY').toUpperCase();
    const entry = Number(tr.entry_price ?? 0);
    const lot = Number(tr.lot_size ?? 0.1);
    const lev = Number(tr.leverage ?? battle.leverage ?? 100);
    const sl = tr.stop_loss != null ? Number(tr.stop_loss) : null;
    const tp = tr.take_profit != null ? Number(tr.take_profit) : null;
    const mark = Number(marks[sym] ?? entry);

    const hitSl = sl != null && ((side === 'BUY' && mark <= sl) || (side === 'SELL' && mark >= sl));
    const hitTp = tp != null && ((side === 'BUY' && mark >= tp) || (side === 'SELL' && mark <= tp));

    if (hitSl || hitTp) {
      const realized = calcFloatingInr(side, entry, mark, lot, lev);
      await fetch(`${sb.url}/rest/v1/vip_trades?id=eq.${encodeURIComponent(String(tr.id))}`, {
        method: 'PATCH',
        headers: { ...sb.headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          status: 'CLOSED',
          exit_price: mark,
          realized_pnl_inr: realized,
          close_reason: hitSl ? 'SL_HIT' : 'TP_HIT',
          closed_at: nowIso,
        }),
      });
      closedAutoCount += 1;
    } else {
      const flt = calcFloatingInr(side, entry, mark, lot, lev);
      floatingByUser[uid] = Number(((floatingByUser[uid] ?? 0) + flt).toFixed(2));
      openCountByUser[uid] = (openCountByUser[uid] ?? 0) + 1;
    }
  }

  const snapshotRows: Array<Record<string, unknown>> = [];
  for (const p of participants as Array<Record<string, unknown>>) {
    if (p.role !== 'TRADER') continue;
    const uid = String(p.user_id);
    const balance = Number(p.balance_inr ?? battle.starting_capital_inr ?? 100000);
    const flt = floatingByUser[uid] ?? 0;
    const equity = Number((balance + flt).toFixed(2));
    const maxDdPct = Number((battle.rules as Record<string, unknown> | undefined)?.max_dd_pct ?? 10);
    const startCap = Math.max(1, Number(battle.starting_capital_inr ?? 100000));
    const ddPct = ((startCap - equity) / startCap) * 100;
    const breached = Boolean(p.breached) || ddPct >= maxDdPct;

    await fetch(
      `${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(uid)}`,
      {
        method: 'PATCH',
        headers: { ...sb.headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          floating_pnl_inr: flt,
          equity_inr: equity,
          open_trades_count: openCountByUser[uid] ?? 0,
          breached,
          breached_at: breached ? (p.breached_at ?? nowIso) : null,
          breach_reason: breached ? (p.breach_reason ?? 'MAX_DD_BREACH') : null,
          updated_at: nowIso,
        }),
      }
    );

    snapshotRows.push({
      battle_id: battleId,
      user_id: uid,
      equity_inr: equity,
      ts: nowIso,
    });
  }

  if (snapshotRows.length > 0) {
    await fetch(`${sb.url}/rest/v1/vip_equity_snapshots`, {
      method: 'POST',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify(snapshotRows),
    });
  }

  return NextResponse.json({
    ok: true,
    closedAutoCount,
    snapshotsWritten: snapshotRows.length,
  });
}
function isGraceExpired(deadlineIso: string | null | undefined, nowMs = Date.now()): boolean {
  if (!deadlineIso) return false;
  const ms = Date.parse(deadlineIso);
  return !Number.isNaN(ms) && nowMs >= ms;
}

function nextStrikeState(currentStrikes: number): { strikes: number; breached: boolean; graceSeconds: number } {
  const strikes = Math.max(0, Number(currentStrikes || 0)) + 1;
  return { strikes, breached: strikes >= MAX_SL_STRIKES, graceSeconds: SL_GRACE_SECONDS };
}
