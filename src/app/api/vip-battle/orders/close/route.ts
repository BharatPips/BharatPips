import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { closeTradesBatch } from '@/lib/vip-battle/trade-service';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const mode =
      body.mode === 'winners' || body.mode === 'losers' ? body.mode : 'all';

    const result = await closeTradesBatch(supabase, {
      idempotencyKey: String(body.idempotency_key),
      battleId: String(body.battle_id),
      userId: String(body.user_id),
      mode,
      exitPricesBySymbol: (body.exit_prices_by_symbol ?? {}) as Record<string, number>,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to close trades';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}