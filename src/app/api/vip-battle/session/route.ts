import { NextRequest, NextResponse } from 'next/server';
import { getVipSupabase, vipMemoryStore } from '@/lib/vip-battle/db';
import { clampLeverage, SL_GRACE_SECONDS } from '@/lib/vip-battle/types';

export const dynamic = 'force-dynamic';

function mapTradeRow(row: any, battleLeverage: number) {
  return {
    id: String(row.id ?? ''),
    userId: String(row.user_id ?? row.userId ?? 'TRADER-01'),
    displayName: String(row.display_name ?? row.user_id ?? 'TRADER-01'),
    symbol: String(row.symbol ?? 'XAUUSD'),
    side: String(row.side ?? 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY',
    orderType: String(row.order_type ?? row.orderType ?? 'MARKET').toUpperCase(),
    status: String(row.status ?? 'OPEN').toUpperCase(),
    quantity: Number(row.quantity ?? 1),
    leverage: clampLeverage(row.leverage ?? battleLeverage, battleLeverage),
    entryPrice: Number(row.entry_price ?? row.entryPrice ?? 0),
    markPrice: Number(row.entry_price ?? row.entryPrice ?? 0),
    exitPrice: row.exit_price != null ? Number(row.exit_price) : null,
    stopLoss: row.stop_loss != null ? Number(row.stop_loss) : null,
    takeProfit: row.take_profit != null ? Number(row.take_profit) : null,
    realizedPnl: Number(row.realized_pnl ?? row.realizedPnl ?? 0),
    openedAt: String(row.opened_at ?? row.openedAt ?? new Date().toISOString()),
    closedAt: row.closed_at ?? null,
    closedReason: row.closed_reason ?? null,
    slGraceDeadline: row.sl_grace_deadline ?? null,
    slStrikes: Number(row.sl_strikes ?? 0),
  };
}

export async function GET(req: NextRequest) {
  const battleId = req.nextUrl.searchParams.get('battleId') ?? '';
  const userId = req.nextUrl.searchParams.get('userId') ?? 'TRADER-01';
  const sb = getVipSupabase();

  let battle: Record<string, any> | null = null;
  let trades: Array<Record<string, any>> = [];
  let strikes = 0;

  if (sb && battleId) {
    const { data: b } = await sb.from('vip_battles').select('*').eq('id', battleId).maybeSingle();
    if (b) battle = b;
    const { data: t } = await sb.from('vip_trades').select('*').eq('battle_id', battleId).eq('user_id', userId).order('opened_at', { ascending: false });
    if (Array.isArray(t)) trades = t;
    const { data: p } = await sb.from('vip_battle_participants').select('sl_strikes').eq('battle_id', battleId).eq('user_id', userId).maybeSingle();
    if (p && typeof p.sl_strikes === 'number') strikes = p.sl_strikes;
  }

  if (!battle && battleId) {
    battle = vipMemoryStore.battles.find((b) => String(b.id) === battleId) ?? null;
  }
  if (trades.length === 0 && battleId) {
    trades = vipMemoryStore.trades.filter((t) => String(t.battle_id) === battleId && String(t.user_id) === userId);
  }

  const lev = clampLeverage(battle?.leverage, 100);
  return NextResponse.json({ ok: true, battle, trades: trades.map((r) => mapTradeRow(r, lev)), strikes });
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
  const orderType = String(body.orderType ?? 'MARKET').toUpperCase();
  const side = String(body.side ?? 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
  const entryPrice = Number(body.entryPrice ?? 0);
  const quantity = Math.max(0.01, Number(body.quantity ?? 1));
  const lev = clampLeverage(battle?.leverage ?? body.leverage, 100);

  const tradeRow: Record<string, any> = {
    id: 'tr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
    battle_id: battleId,
    user_id: userId,
    symbol: String(body.symbol ?? 'XAUUSD').toUpperCase(),
    side,
    order_type: orderType,
    status: orderType === 'MARKET' ? 'OPEN' : 'PENDING',
    quantity,
    leverage: lev,
    entry_price: entryPrice,
    target_price: body.targetPrice ? Number(body.targetPrice) : null,
    exit_price: null,
    stop_loss: sl,
    take_profit: body.takeProfit ? Number(body.takeProfit) : null,
    realized_pnl: 0,
    sl_grace_deadline: sl ? null : new Date(Date.now() + SL_GRACE_SECONDS * 1000).toISOString(),
    sl_strikes: 0,
    opened_at: new Date().toISOString(),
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
    if (!error && data) return NextResponse.json({ ok: true, trade: mapTradeRow(data, lev) });
  }

  vipMemoryStore.trades.unshift(tradeRow);
  return NextResponse.json({ ok: true, trade: mapTradeRow(tradeRow, lev) });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const tradeId = String(body.tradeId ?? '');
  const action = String(body.action ?? '').toUpperCase();
  if (!tradeId) return NextResponse.json({ ok: false, error: 'Missing tradeId' }, { status: 400 });

  const sb = getVipSupabase();
  if (action === 'SET_SL') {
    const nextSl = Number(body.stopLoss);
    if (sb) {
      await sb.from('vip_trades').update({ stop_loss: nextSl, sl_grace_deadline: null }).eq('id', tradeId);
    }
    const mem = vipMemoryStore.trades.find((t) => String(t.id) === tradeId);
    if (mem) {
      mem.stop_loss = nextSl;
      mem.sl_grace_deadline = null;
    }
    return NextResponse.json({ ok: true });
  }

  const exitPrice = Number(body.exitPrice ?? 0);
  const nowIso = new Date().toISOString();
  let realizedPnl = 0;

  const mem = vipMemoryStore.trades.find((t) => String(t.id) === tradeId);
  if (mem) {
    const dir = String(mem.side).toUpperCase() === 'SELL' ? -1 : 1;
    const px = exitPrice > 0 ? exitPrice : Number(mem.entry_price ?? 0);
    realizedPnl = Number(((px - Number(mem.entry_price ?? 0)) * dir * Number(mem.quantity ?? 1)).toFixed(2));
    mem.status = 'CLOSED';
    mem.exit_price = px;
    mem.realized_pnl = realizedPnl;
    mem.closed_at = nowIso;
    mem.closed_reason = 'MANUAL_CLOSE';
  }

  if (sb) {
    const { data: row } = await sb.from('vip_trades').select('*').eq('id', tradeId).maybeSingle();
    if (row) {
      const dir = String(row.side).toUpperCase() === 'SELL' ? -1 : 1;
      const px = exitPrice > 0 ? exitPrice : Number(row.entry_price ?? 0);
      realizedPnl = Number(((px - Number(row.entry_price ?? 0)) * dir * Number(row.quantity ?? 1)).toFixed(2));
      await sb
        .from('vip_trades')
        .update({ status: 'CLOSED', exit_price: px, realized_pnl: realizedPnl, closed_at: nowIso, closed_reason: 'MANUAL_CLOSE' })
        .eq('id', tradeId);
    }
  }

  return NextResponse.json({ ok: true, realizedPnl });
}