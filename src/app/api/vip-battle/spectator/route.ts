import { NextRequest, NextResponse } from 'next/server';
import { getVipSupabase, vipMemoryStore } from '@/lib/vip-battle/db';
import { clampLeverage } from '@/lib/vip-battle/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const battleId = req.nextUrl.searchParams.get('battleId') ?? '';
  const sb = getVipSupabase();
  let battle: Record<string, any> | null = null;
  let leaderboard: Array<Record<string, any>> = [];
  let rawTrades: Array<Record<string, any>> = [];

  if (sb && battleId) {
    const { data: b } = await sb.from('vip_battles').select('*').eq('id', battleId).maybeSingle();
    if (b) battle = b;
    const { data: p } = await sb
      .from('vip_battle_participants')
      .select('*')
      .eq('battle_id', battleId)
      .eq('role', 'TRADER')
      .order('equity_inr', { ascending: false });
    if (Array.isArray(p)) {
      leaderboard = p.map((row: any) => ({
        userId: row.user_id,
        displayName: row.display_name ?? row.user_id,
        equityInr: Number(row.equity_inr ?? 100000),
        pnlInr: Number(row.pnl_inr ?? 0),
        slStrikes: Number(row.sl_strikes ?? 0),
        breached: Boolean(row.breached),
      }));
    }
    const { data: t } = await sb.from('vip_trades').select('*').eq('battle_id', battleId).order('opened_at', { ascending: false }).limit(100);
    if (Array.isArray(t)) rawTrades = t;
  }

  if (!battle && battleId) {
    battle = vipMemoryStore.battles.find((b) => String(b.id) === battleId) ?? null;
  }
  if (rawTrades.length === 0 && battleId) {
    rawTrades = vipMemoryStore.trades.filter((t) => String(t.battle_id) === battleId);
  }

  const lev = clampLeverage(battle?.leverage, 100);
  const trades = rawTrades.map((row: any) => ({
    id: String(row.id ?? ''),
    userId: String(row.user_id ?? 'TRADER-01'),
    displayName: String(row.display_name ?? row.user_id ?? 'TRADER-01'),
    symbol: String(row.symbol ?? 'XAUUSD'),
    side: String(row.side ?? 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY',
    orderType: String(row.order_type ?? 'MARKET').toUpperCase(),
    status: String(row.status ?? 'OPEN').toUpperCase(),
    quantity: Number(row.quantity ?? 1),
    leverage: clampLeverage(row.leverage ?? lev, lev),
    entryPrice: Number(row.entry_price ?? 0),
    markPrice: Number(row.entry_price ?? 0),
    exitPrice: row.exit_price != null ? Number(row.exit_price) : null,
    stopLoss: row.stop_loss != null ? Number(row.stop_loss) : null,
    takeProfit: row.take_profit != null ? Number(row.take_profit) : null,
    realizedPnl: Number(row.realized_pnl ?? 0),
    openedAt: String(row.opened_at ?? new Date().toISOString()),
    closedAt: row.closed_at ?? null,
    closedReason: row.closed_reason ?? null,
    slGraceDeadline: row.sl_grace_deadline ?? null,
    slStrikes: Number(row.sl_strikes ?? 0),
  }));

  return NextResponse.json({ ok: true, battle, leaderboard, trades });
}