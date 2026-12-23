import { NextRequest, NextResponse } from 'next/server';
import { getVipSupabase, vipMemoryStore } from '@/lib/vip-battle/db';
import { clampLeverage, SETTLEMENT_LOCK_SECONDS } from '@/lib/vip-battle/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const scope = req.nextUrl.searchParams.get('scope') ?? 'admin';
  const sb = getVipSupabase();

  if (sb) {
    const query = sb.from('vip_battles').select('*').order('created_at', { ascending: false });
    const { data, error } =
      scope === 'public'
        ? await query.neq('visibility', 'ADMIN')
        : await query;
    if (!error && Array.isArray(data)) {
      return NextResponse.json({ ok: true, battles: data });
    }
  }

  const list =
    scope === 'public'
      ? vipMemoryStore.battles.filter((b) => String(b.visibility ?? 'BOTH').toUpperCase() !== 'ADMIN')
      : vipMemoryStore.battles;
  return NextResponse.json({ ok: true, battles: list });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const id = 'vip-' + Date.now().toString(36);
  const durationMinutes = Math.max(1, Number(body.duration_minutes ?? 60));
  const startCap = Math.max(1000, Number(body.starting_capital ?? 100000));
  const lev = clampLeverage(body.leverage, 100);
  const nowIso = new Date().toISOString();

  const row: Record<string, any> = {
    id,
    title: String(body.title ?? 'BharatPips VIP Desk'),
    tier: String(body.tier ?? 'PRO'),
    mode: String(body.mode ?? 'SIMPLE'),
    visibility: String(body.visibility ?? 'BOTH').toUpperCase(),
    status: 'LOBBY',
    leverage: lev,
    starting_capital: startCap,
    starting_capital_inr: startCap,
    duration_minutes: durationMinutes,
    duration_seconds: durationMinutes * 60,
    duration_sec: durationMinutes * 60,
    remaining_seconds: durationMinutes * 60,
    paused_remaining_sec: null,
    trader_pass: String(body.trader_pass ?? 'VIP-TRADE-01'),
    spectator_pass: String(body.spectator_pass ?? 'VIP-WATCH-01'),
    allowed_symbols:
      Array.isArray(body.allowed_symbols) && body.allowed_symbols.length
        ? body.allowed_symbols
        : ['XAUUSD', 'BTCUSDT', 'ETHUSDT', 'EURUSD'],
    starts_at: null,
    ends_at: null,
    lock_ends_at: null,
    ended_at: null,
    settled_at: null,
    created_by: 'BP001',
    created_at: nowIso,
    updated_at: nowIso,
  };

  const sb = getVipSupabase();
  if (sb) {
    const { data, error } = await sb.from('vip_battles').insert(row).select('*').single();
    if (!error && data) {
      return NextResponse.json({ ok: true, battle: data });
    }
  }

  vipMemoryStore.battles.unshift(row);
  return NextResponse.json({ ok: true, battle: row });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const battleId = String(body.battleId ?? '');
  const action = String(body.action ?? '').toUpperCase();
  if (!battleId) return NextResponse.json({ ok: false, error: 'Missing battleId' }, { status: 400 });

  const sb = getVipSupabase();
  let cur: Record<string, any> | null = null;

  if (sb) {
    const { data } = await sb.from('vip_battles').select('*').eq('id', battleId).maybeSingle();
    if (data) cur = { ...data };
  }
  if (!cur) {
    cur = vipMemoryStore.battles.find((b) => String(b.id) === battleId) ?? null;
  }
  if (!cur) return NextResponse.json({ ok: false, error: 'Battle not found' }, { status: 404 });

  const now = Date.now();
  const patch: Record<string, any> = { updated_at: new Date(now).toISOString() };

  if (action === 'LIVE' || action === 'RESUME') {
    const rem = Number(cur.paused_remaining_sec ?? cur.remaining_seconds ?? cur.duration_seconds ?? 3600);
    patch.status = 'LIVE';
    patch.starts_at = cur.starts_at ?? new Date(now).toISOString();
    patch.ends_at = new Date(now + Math.max(1, rem) * 1000).toISOString();
    patch.paused_remaining_sec = null;
  } else if (action === 'PAUSED') {
    const endsMs = cur.ends_at ? Date.parse(String(cur.ends_at)) : now;
    const rem = Math.max(0, Math.floor((endsMs - now) / 1000));
    patch.status = 'PAUSED';
    patch.paused_remaining_sec = rem;
    patch.remaining_seconds = rem;
  } else if (action === 'EXTEND_5M' || action === 'EXTEND_15M') {
    const mins = Number(body.addMinutes ?? (action === 'EXTEND_15M' ? 15 : 5));
    const baseMs = cur.ends_at ? Math.max(now, Date.parse(String(cur.ends_at))) : now;
    patch.ends_at = new Date(baseMs + mins * 60 * 1000).toISOString();
  } else if (action === 'LOCKING') {
    patch.status = 'LOCKING';
    patch.lock_ends_at = new Date(now + SETTLEMENT_LOCK_SECONDS * 1000).toISOString();
  } else if (action === 'ENDED') {
    patch.status = 'ENDED';
    patch.ended_at = new Date(now).toISOString();
    patch.settled_at = new Date(now).toISOString();
  }

  const merged = { ...cur, ...patch };
  if (sb) {
    const { data, error } = await sb.from('vip_battles').update(patch).eq('id', battleId).select('*').maybeSingle();
    if (!error && data) {
      return NextResponse.json({ ok: true, battle: data });
    }
  }

  const idx = vipMemoryStore.battles.findIndex((b) => String(b.id) === battleId);
  if (idx !== -1) vipMemoryStore.battles[idx] = merged;
  return NextResponse.json({ ok: true, battle: merged });
}

export async function DELETE(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const battleId = String(body.battleId ?? '');
  if (!battleId) return NextResponse.json({ ok: false, error: 'Missing battleId' }, { status: 400 });

  const sb = getVipSupabase();
  if (sb) {
    const { data: battleRow } = await sb.from('vip_battles').select('*').eq('id', battleId).maybeSingle();
    const { data: parts } = await sb.from('vip_battle_participants').select('*').eq('battle_id', battleId);
    if (battleRow && Array.isArray(parts) && parts.length > 0) {
      const archiveRows = parts.map((p: any, idx: number) => ({
        battle_id: battleId,
        battle_title: String(battleRow.title ?? battleId),
        user_id: String(p.user_id),
        display_name: String(p.display_name ?? p.user_id),
        final_rank: p.breached ? null : idx + 1,
        final_equity_inr: Number(p.equity_inr ?? battleRow.starting_capital_inr ?? 100000),
        final_pnl_inr: Number(p.pnl_inr ?? 0),
        sl_strikes: Number(p.sl_strikes ?? 0),
        breached: Boolean(p.breached),
        breach_reason: p.breach_reason ?? null,
        settled_at: new Date().toISOString(),
      }));
      await sb.from('vip_battle_history').insert(archiveRows);
    }
    await sb.from('vip_battle_messages').delete().eq('battle_id', battleId);
    await sb.from('vip_trades').delete().eq('battle_id', battleId);
    await sb.from('vip_battle_participants').delete().eq('battle_id', battleId);
    await sb.from('vip_battles').delete().eq('id', battleId);
  }

  vipMemoryStore.battles = vipMemoryStore.battles.filter((b) => String(b.id) !== battleId);
  vipMemoryStore.messages = vipMemoryStore.messages.filter((m) => String(m.battle_id) !== battleId);
  vipMemoryStore.trades = vipMemoryStore.trades.filter((t) => String(t.battle_id) !== battleId);
  return NextResponse.json({ ok: true, deleted: battleId });
}