import { NextRequest, NextResponse } from 'next/server';
import { computeRankBoard, type RankableParticipant } from '@/lib/vip-battle/rank-board';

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

export async function GET(req: NextRequest) {
  const battleId = (req.nextUrl.searchParams.get('battleId') ?? '').trim();
  const compareA = (req.nextUrl.searchParams.get('compareA') ?? '').trim();
  const compareB = (req.nextUrl.searchParams.get('compareB') ?? '').trim();

  if (!battleId) {
    return NextResponse.json({ ok: false, error: 'battleId is required.' }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });
  }

  const [bRes, pRes, sRes, eRes] = await Promise.all([
    fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, { headers: sb.headers, cache: 'no-store' }),
    fetch(`${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}`, { headers: sb.headers, cache: 'no-store' }),
    fetch(`${sb.url}/rest/v1/vip_equity_snapshots?battle_id=eq.${encodeURIComponent(battleId)}&order=ts.asc&limit=400`, {
      headers: sb.headers,
      cache: 'no-store',
    }),
    fetch(`${sb.url}/rest/v1/vip_battle_events?battle_id=eq.${encodeURIComponent(battleId)}&order=created_at.desc&limit=40`, {
      headers: sb.headers,
      cache: 'no-store',
    }),
  ]);

  const battles = bRes.ok ? await bRes.json() : [];
  const battle = battles?.[0];
  if (!battle) {
    return NextResponse.json({ ok: false, error: 'Battle not found.' }, { status: 404 });
  }

  // Idempotent 00:00:00 rank lock
  if (battle.status === 'LIVE' && battle.ends_at && Date.parse(battle.ends_at) <= Date.now()) {
    const nowIso = new Date().toISOString();
    await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&settled_at=is.null`, {
      method: 'PATCH',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ status: 'ENDED', settled_at: nowIso, updated_at: nowIso }),
    });
    battle.status = 'ENDED';
    battle.settled_at = battle.settled_at ?? nowIso;
  }

  const participants = pRes.ok ? await pRes.json() : [];
  const snapshots = sRes.ok ? await sRes.json() : [];
  const events = eRes.ok ? await eRes.json() : [];

  const rankInput: RankableParticipant[] = participants.map((p: Record<string, unknown>) => ({
    userId: String(p.user_id),
    displayName: String(p.display_name ?? p.user_id),
    role: String(p.role) === 'SPECTATOR' ? 'SPECTATOR' : 'TRADER',
    balanceInr: Number(p.balance_inr ?? 0),
    equityInr: Number(p.equity_inr ?? 0),
    breached: Boolean(p.breached),
    breachedAt: (p.breached_at as string | null) ?? null,
  }));

  const leaderboard = computeRankBoard(rankInput);
  const spectatorCount = participants.filter((p: Record<string, unknown>) => p.role === 'SPECTATOR').length;

  // Build compact curves for drill-down & comparison
  const curvesByUser: Record<string, Array<{ ts: string; equityInr: number }>> = {};
  for (const row of snapshots as Array<Record<string, unknown>>) {
    const uid = String(row.user_id);
    if (!curvesByUser[uid]) curvesByUser[uid] = [];
    curvesByUser[uid].push({ ts: String(row.ts), equityInr: Number(row.equity_inr ?? 0) });
  }

  // Rivalry detection ("Neck and neck!") when top two active traders are within 1.5% equity
  const activeTop = leaderboard.filter((r) => !r.breached).slice(0, 2);
  let rivalryBanner: string | null = null;
  if (activeTop.length === 2) {
    const diff = Math.abs(activeTop[0].equityInr - activeTop[1].equityInr);
    const base = Math.max(1, Number(battle.starting_capital_inr ?? 100000));
    if ((diff / base) * 100 <= 1.5) {
      rivalryBanner = `${activeTop[0].displayName} vs ${activeTop[1].displayName} — Neck and neck!`;
    }
  }

  const metricsByUser: Record<string, Record<string, unknown>> = {};
  for (const p of participants as Array<Record<string, unknown>>) {
    metricsByUser[String(p.user_id)] = {
      realizedPnlInr: Number(p.realized_pnl_inr ?? 0),
      floatingPnlInr: Number(p.floating_pnl_inr ?? 0),
      openTradesCount: Number(p.open_trades_count ?? 0),
      closedTradesCount: Number(p.closed_trades_count ?? 0),
      wins: Number(p.wins ?? 0),
      losses: Number(p.losses ?? 0),
      bestTradeInr: Number(p.best_trade_inr ?? 0),
      worstTradeInr: Number(p.worst_trade_inr ?? 0),
      breachReason: p.breach_reason ?? null,
    };
  }

  const comparison =
    compareA && compareB
      ? {
          a: { userId: compareA, metrics: metricsByUser[compareA] ?? null, curve: curvesByUser[compareA] ?? [] },
          b: { userId: compareB, metrics: metricsByUser[compareB] ?? null, curve: curvesByUser[compareB] ?? [] },
        }
      : null;

  const isEnded = battle.status === 'ENDED' || Boolean(battle.settled_at);
  const podium = isEnded ? leaderboard.filter((r) => !r.breached).slice(0, 3) : [];

  return NextResponse.json({
    ok: true,
    battle: {
      id: battle.id,
      title: battle.title,
      tier: battle.tier,
      mode: battle.mode,
      status: battle.status,
      starting_capital_inr: battle.starting_capital_inr,
      current_round: battle.current_round,
      total_rounds: battle.total_rounds,
      ends_at: battle.ends_at,
      settled_at: battle.settled_at,
    },
    spectatorCount,
    rivalryBanner,
    leaderboard,
    metricsByUser,
    curvesByUser,
    comparison,
    podium,
    events,
  });
}