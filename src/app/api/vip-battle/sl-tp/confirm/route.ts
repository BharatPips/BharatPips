import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { confirmTradeSlTp } from '@/lib/vip-battle/trade-service';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const result = await confirmTradeSlTp(supabase, {
      idempotencyKey: String(body.idempotency_key),
      battleId: String(body.battle_id),
      userId: String(body.user_id),
      tradeId: String(body.trade_id),
      slPrice: body.sl_price ?? null,
      tpPrice: body.tp_price ?? null,
      estimatedLossInr: body.estimated_loss_inr ?? null,
      estimatedProfitInr: body.estimated_profit_inr ?? null,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to confirm SL/TP';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}