import type { SupabaseClient } from '@supabase/supabase-js';

export interface ConfirmSlTpInput {
  idempotencyKey: string;
  battleId: string;
  userId: string;
  tradeId: string;
  slPrice: number | null;
  tpPrice: number | null;
  estimatedLossInr: number | null;
  estimatedProfitInr: number | null;
}

export async function confirmTradeSlTp(db: SupabaseClient, input: ConfirmSlTpInput) {
  const { data: existing } = await db
    .from('action_idempotency_keys')
    .select('response_json')
    .eq('idempotency_key', input.idempotencyKey)
    .maybeSingle();

  if (existing?.response_json) {
    return existing.response_json;
  }

  const { data: battle, error: battleErr } = await db
    .from('vip_battles')
    .select('status')
    .eq('id', input.battleId)
    .single();

  if (battleErr || !battle) throw new Error('Battle not found');
  if (battle.status !== 'live') {
    throw new Error(`Cannot confirm SL/TP while battle status is ${battle.status}`);
  }

  const { data: participant } = await db
    .from('battle_participants')
    .select('id, is_breached, is_kicked')
    .eq('battle_id', input.battleId)
    .eq('user_id', input.userId)
    .eq('role', 'trader')
    .single();

  if (!participant || participant.is_breached || participant.is_kicked) {
    throw new Error('Trader is breached or not active');
  }

  const nowIso = new Date().toISOString();

  const { data: trade, error: tradeErr } = await db
    .from('battle_trades')
    .update({
      sl_price: input.slPrice,
      tp_price: input.tpPrice,
      sl_tp_confirmed: true,
    })
    .eq('id', input.tradeId)
    .eq('battle_id', input.battleId)
    .eq('user_id', input.userId)
    .in('status', ['open', 'pending'])
    .select('*')
    .single();

  if (tradeErr || !trade) throw new Error('Trade not eligible for SL/TP confirmation');

  await db.from('trade_sl_tp_drafts').insert({
    battle_id: input.battleId,
    user_id: input.userId,
    trade_id: input.tradeId,
    symbol: trade.symbol,
    draft_sl: input.slPrice,
    draft_tp: input.tpPrice,
    estimated_loss_inr: input.estimatedLossInr,
    estimated_profit_inr: input.estimatedProfitInr,
    confirmed_at: nowIso,
    updated_at: nowIso,
  });

  const payload = { ok: true, trade, confirmed_at: nowIso };

  await db.from('action_idempotency_keys').insert({
    idempotency_key: input.idempotencyKey,
    user_id: input.userId,
    action_type: 'confirm_sl_tp',
    response_json: payload,
  });

  return payload;
}

export async function closeTradesBatch(
  db: SupabaseClient,
  params: {
    idempotencyKey: string;
    battleId: string;
    userId: string;
    mode: 'all' | 'winners' | 'losers';
    exitPricesBySymbol: Record<string, number>;
  }
) {
  const { data: cached } = await db
    .from('action_idempotency_keys')
    .select('response_json')
    .eq('idempotency_key', params.idempotencyKey)
    .maybeSingle();
  if (cached?.response_json) return cached.response_json;

  const { data: openTrades } = await db
    .from('battle_trades')
    .select('*')
    .eq('battle_id', params.battleId)
    .eq('user_id', params.userId)
    .eq('status', 'open');

  const targets = (openTrades ?? []).filter((t) => {
    if (params.mode === 'winners') return Number(t.floating_pnl_inr) > 0;
    if (params.mode === 'losers') return Number(t.floating_pnl_inr) < 0;
    return true;
  });

  const now = new Date();
  const closedIds: string[] = [];
  let totalRealized = 0;
  let releasedMargin = 0;

  for (const trade of targets) {
    const exitPrice = params.exitPricesBySymbol[trade.symbol] ?? trade.entry_price;
    const realized = Number(trade.floating_pnl_inr ?? 0);
    const openedAtMs = trade.opened_at ? new Date(trade.opened_at).getTime() : now.getTime();
    const holdingSeconds = Math.max(0, Math.floor((now.getTime() - openedAtMs) / 1000));

    await db
      .from('battle_trades')
      .update({
        status: 'closed',
        exit_price: exitPrice,
        realized_pnl_inr: realized,
        floating_pnl_inr: 0,
        closed_at: now.toISOString(),
        holding_seconds: holdingSeconds,
      })
      .eq('id', trade.id);

    closedIds.push(trade.id);
    totalRealized += realized;
    releasedMargin += Number(trade.margin_locked_inr ?? 0);
  }

  const { data: participant } = await db
    .from('battle_participants')
    .select('*')
    .eq('battle_id', params.battleId)
    .eq('user_id', params.userId)
    .eq('role', 'trader')
    .single();

  if (participant && closedIds.length > 0) {
    const nextCash = Number((Number(participant.cash_balance_inr) + totalRealized).toFixed(2));
    const nextRealized = Number((Number(participant.realized_pnl_inr) + totalRealized).toFixed(2));
    const nextMargin = Math.max(0, Number((Number(participant.margin_used_inr) - releasedMargin).toFixed(2)));
    const winsAdded = targets.filter((t) => Number(t.floating_pnl_inr) > 0).length;

    await db
      .from('battle_participants')
      .update({
        cash_balance_inr: nextCash,
        realized_pnl_inr: nextRealized,
        margin_used_inr: nextMargin,
        total_trades: Number(participant.total_trades) + closedIds.length,
        winning_trades: Number(participant.winning_trades) + winsAdded,
      })
      .eq('id', participant.id);
  }

  const result = { ok: true, closed_count: closedIds.length, closed_ids: closedIds, realized_pnl_inr: totalRealized };
  await db.from('action_idempotency_keys').insert({
    idempotency_key: params.idempotencyKey,
    user_id: params.userId,
    action_type: `close_${params.mode}`,
    response_json: result,
  });

  return result;
}