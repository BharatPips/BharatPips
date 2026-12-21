import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { approveLateJoinRequest } from '@/lib/vip-battle/admin-service';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const result = await approveLateJoinRequest(supabase, {
      requestId: String(body.request_id),
      adminUserId: String(body.admin_user_id),
      passCode: String(body.pass_code ?? 'VIP-PASS'),
      seatLabel: body.seat_label ? String(body.seat_label) : undefined,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Approval failed';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}