import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { calculateMarginRequiredInr } from '@/lib/vip-battle/engine';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const idempotencyKey = String(body.idempotency_key ?? '');
    const battleId = String(body.battle_id ?? '');
    const userId = String(body.user_id ?? '');
    const symbol = String(body.symbol ?? 'EURUSD');
    const side = body.side === 'sell' ? 'sell' : 'buy';
    const lots = Number(body.lots ?? 0);
    const entryPrice = Number(body.entry_price ?? 0);
    const slPrice = body.sl_price === null || body.sl_price === undefined ? null : Number(body.sl_price);
    const tpPrice = body.tp_price === null || body.tp_price === undefined ? null : Number(body.tp_price);

    if (!battleId || !userId || lots <= 0 || entryPrice <= 0) {
      return NextResponse.json({ ok: false, error: 'Invalid order payload' }, { status: 400 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    if (idempotencyKey) {
      const { data: existing } = await supabase
        .from('action_idempotency_keys')
        .select('response_json')
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();
      if (existing?.response_json) {
        return NextResponse.json(existing.response_json);
      }
    }

    const { data: battle } = await supabase
      .from('vip_battles')
      .select('id, status, leverage')
      .eq('id', battleId)
      .single();

    if (!battle || battle.status !== 'live') {
      return NextResponse.json({ ok: false, error: 'Battle is not live' }, { status: 400 });
    }

    const { data: participant } = await supabase
      .from('battle_participants')
      .select('id, cash_balance_inr, floating_pnl_inr, margin_used_inr, is_breached, is_kicked')
      .eq('battle_id', battleId)
      .eq('user_id', userId)
      .eq('role', 'trader')
      .single();

    if (!participant || participant.is_breached || participant.is_kicked) {
      return NextResponse.json({ ok: false, error: 'Trader ineligible or breached' }, { status: 400 });
    }

    const leverage = Number(battle.leverage ?? 100);
    const marginRequired = calculateMarginRequiredInr({
      lots,
      contractSize: 100000,
      price: entryPrice,
      leverage,
      inrPerQuoteUnit: 84,
    });

    const liveCapital = Number(participant.cash_balance_inr) + Number(participant.floating_pnl_inr);
    const nextMarginUsed = Number(participant.margin_used_inr) + marginRequired;

    if (nextMarginUsed > liveCapital) {
      return NextResponse.json({ ok: false, error: 'Insufficient free margin in INR' }, { status: 400 });
    }

    const nowIso = new Date().toISOString();

    const { data: trade, error: tradeErr } = await supabase
      .from('battle_trades')
      .insert({
        battle_id: battleId,
        participant_id: participant.id,
        user_id: userId,
        symbol,
        side,
        order_type: 'market',
        status: 'open',
        lots,
        leverage_used: leverage,
        margin_locked_inr: marginRequired,
        entry_price: entryPrice,
        sl_price: slPrice,
        tp_price: tpPrice,
        sl_tp_confirmed: Boolean(slPrice !== null || tpPrice !== null),
        opened_at: nowIso,
      })
      .select('*')
      .single();

    if (tradeErr || !trade) {
      throw new Error(tradeErr?.message ?? 'Failed to open trade');
    }

    await supabase
      .from('battle_participants')
      .update({ margin_used_inr: Number(nextMarginUsed.toFixed(2)) })
      .eq('id', participant.id);

    const response = { ok: true, trade, margin_locked_inr: marginRequired };

    if (idempotencyKey) {
      await supabase.from('action_idempotency_keys').insert({
        idempotency_key: idempotencyKey,
        user_id: userId,
        action_type: 'open_market_order',
        response_json: response,
      });
    }

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Order execution failed';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}