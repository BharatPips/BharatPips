import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { setBattleVisibility } from '@/lib/vip-battle/admin-service';

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const visibility = body.visibility === 'app_and_admin' ? 'app_and_admin' : 'admin';
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const battle = await setBattleVisibility(
      supabase,
      String(body.battle_id),
      String(body.admin_user_id),
      visibility
    );

    return NextResponse.json({ ok: true, battle });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update visibility';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}