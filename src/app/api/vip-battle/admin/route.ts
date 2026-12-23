import { NextRequest, NextResponse } from 'next/server';
import { clampLeverage, SETTLEMENT_LOCK_SECONDS } from '@/lib/vip-battle/types';

export const dynamic = 'force-dynamic';

const memoryBattles: Array<Record<string, any>> = [];

export async function GET() {
  return NextResponse.json({ ok: true, battles: memoryBattles });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const id = 'vip-' + Date.now().toString(36);
  const durationMinutes = Math.max(1, Number(body.duration_minutes ?? 60));
  const row = {
    id,
    title: String(body.title ?? 'BharatPips VIP Desk'),
    tier: String(body.tier ?? 'PRO'),
    mode: String(body.mode ?? 'SIMPLE'),
    visibility: String(body.visibility ?? 'BOTH'),
    status: 'LOBBY',
    leverage: clampLeverage(body.leverage, 100),
    starting_capital: Number(body.starting_capital ?? 100000),
    starting_capital_inr: Number(body.starting_capital ?? 100000),
    duration_minutes: durationMinutes,
    duration_seconds: durationMinutes * 60,
    remaining_seconds: durationMinutes * 60,
    trader_pass: String(body.trader_pass ?? 'VIP-TRADE-01'),
    spectator_pass: String(body.spectator_pass ?? 'VIP-WATCH-01'),
    allowed_symbols: Array.isArray(body.allowed_symbols) && body.allowed_symbols.length ? body.allowed_symbols : ['XAUUSD', 'BTCUSDT', 'ETHUSDT', 'EURUSD'],
    starts_at: null,
    ends_at: null,
    lock_ends_at: null,
    settled_at: null,
  };
  memoryBattles.unshift(row);
  return NextResponse.json({ ok: true, battle: row });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const battleId = String(body.battleId ?? '');
  const action = String(body.action ?? '').toUpperCase();
  const cur = memoryBattles.find((b) => String(b.id) === battleId);
  if (!cur) return NextResponse.json({ ok: false, error: 'Battle not found' }, { status: 404 });

  const now = Date.now();
  if (action === 'LIVE' || action === 'RESUME') {
    const rem = Number(cur.paused_remaining_sec ?? cur.remaining_seconds ?? cur.duration_seconds ?? 3600);
    cur.status = 'LIVE';
    cur.starts_at = cur.starts_at ?? new Date(now).toISOString();
    cur.ends_at = new Date(now + rem * 1000).toISOString();
    cur.paused_remaining_sec = null;
  } else if (action === 'PAUSED') {
    const endsMs = cur.ends_at ? Date.parse(String(cur.ends_at)) : now;
    cur.paused_remaining_sec = Math.max(0, Math.floor((endsMs - now) / 1000));
    cur.status = 'PAUSED';
  } else if (action === 'EXTEND_5M' || action === 'EXTEND_15M') {
    const mins = Number(body.addMinutes ?? (action === 'EXTEND_15M' ? 15 : 5));
    const baseMs = cur.ends_at ? Math.max(now, Date.parse(String(cur.ends_at))) : now;
    cur.ends_at = new Date(baseMs + mins * 60 * 1000).toISOString();
  } else if (action === 'LOCKING') {
    cur.status = 'LOCKING';
    cur.lock_ends_at = new Date(now + SETTLEMENT_LOCK_SECONDS * 1000).toISOString();
  } else if (action === 'ENDED') {
    cur.status = 'ENDED';
    cur.settled_at = new Date(now).toISOString();
  }
  return NextResponse.json({ ok: true, battle: cur });
}

export async function DELETE(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const battleId = String(body.battleId ?? '');
  const idx = memoryBattles.findIndex((b) => String(b.id) === battleId);
  if (idx !== -1) memoryBattles.splice(idx, 1);
  return NextResponse.json({ ok: true, deleted: battleId });
}