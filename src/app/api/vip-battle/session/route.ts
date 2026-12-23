import { NextRequest, NextResponse } from 'next/server';
import { getVipSupabase, vipMemoryStore } from '@/lib/vip-battle/db';
import { clampLeverage, SL_GRACE_SECONDS } from '@/lib/vip-battle/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const battleId = req.nextUrl.searchParams.get('battleId') ?? '';
  const sb = getVipSupabase();
  let battle: Record<string, any> | null = null;

  if (sb && battleId) {
    const { data } = await sb.from('vip_battles').select('*').eq('id', battleId).maybeSingle();
    if (data) battle = data;
  }
  if (!battle && battleId) {
    battle = vipMemoryStore.battles.find((b) => String(b.id) === battleId) ?? null;
  }

  return NextResponse.json({ ok: true, battle, strikes: 0 });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const battleId = String(body.battleId ?? '').trim();
  const userId = String(body.userId ?? 'TRADER-01').trim();
  if (!battleId) return NextResponse.json({ ok: false, error: 'Missing battleId' }, { status: 400 });

  const sb = getVipSupabase();
  let battle: Record<string, any> | null = null;
  if (sb) {
    const { data } = await sb.from('vip_battles').select('*').eq('id', battleId).maybeSingle();
    if (data) battle = data;
  }
  if (!battle) {
    battle = vipMemoryStore.battles.find((b) => String(b.id) === battleId) ?? null;
  }
  if (battle && String(battle.status).toUpperCase() !== 'LIVE') {
    return NextResponse.json({ ok: false, error: 'Battle is not LIVE' }, { status: 409 });
  }

  const sl = body.stopLoss === null || body.stopLoss === undefined || body.stopLoss === '' ? null : Number(body.stopLoss);
  const tradeRow = {
    battle_id: battleId,
    user_id: userId,
    symbol: String(body.symbol ?? 'XAUUSD').toUpperCase(),
    side: String(body.side ?? 'BUY').toUpperCase(),
    order_type: String(body.orderType ?? 'MARKET').toUpperCase(),
    status: String(body.orderType ?? 'MARKET').toUpperCase() === 'MARKET' ? 'OPEN' : 'PENDING',
    quantity: Math.max(0.01, Number(body.quantity ?? 1)),
    leverage: clampLeverage(battle?.leverage ?? body.leverage, 100),
    entry_price: Number(body.entryPrice ?? 0),
    target_price: body.targetPrice ? Number(body.targetPrice) : null,
    stop_loss: sl,
    take_profit: body.takeProfit ? Number(body.takeProfit) : null,
    sl_grace_deadline: sl ? null : new Date(Date.now() + SL_GRACE_SECONDS * 1000).toISOString(),
    sl_strikes: 0,
  };

  if (sb) {
    await sb.from('vip_battle_participants').upsert(
      {
        battle_id: battleId,
        user_id: userId,
        display_name: userId,
        role: 'TRADER',
        equity_inr: Number(battle?.starting_capital_inr ?? 100000),
      },
      { onConflict: 'battle_id,user_id,role' }
    );
    const { data, error } = await sb.from('vip_trades').insert(tradeRow).select('*').single();
    if (!error && data) return NextResponse.json({ ok: true, trade: data });
  }

  vipMemoryStore.trades.push(tradeRow);
  return NextResponse.json({ ok: true, trade: tradeRow });
}