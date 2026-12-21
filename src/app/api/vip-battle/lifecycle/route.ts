import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

type Action = 'start' | 'pause' | 'resume' | 'freeze' | 'extend' | 'end';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action) as Action;
    const battleId = String(body.battle_id);
    const adminUserId = String(body.admin_user_id);
    const extendSeconds = Number(body.extend_seconds ?? 300);

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: battle, error } = await supabase
      .from('vip_battles')
      .select('*')
      .eq('id', battleId)
      .single();

    if (error || !battle) {
      return NextResponse.json({ ok: false, error: 'Battle not found' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const patch: Record<string, unknown> = { updated_at: nowIso };

    if (action === 'start') {
      patch.status = 'live';
      patch.rules_frozen = true;
      patch.started_at = battle.started_at ?? nowIso;
    } else if (action === 'pause') {
      patch.status = 'paused';
    } else if (action === 'resume') {
      patch.status = 'live';
    } else if (action === 'freeze') {
      patch.status = 'frozen';
      patch.rules_frozen = true;
    } else if (action === 'extend') {
      patch.remaining_seconds = Number(battle.remaining_seconds ?? 0) + Math.max(0, extendSeconds);
    } else if (action === 'end') {
      patch.status = 'ended';
      patch.ended_at = nowIso;
    } else {
      return NextResponse.json({ ok: false, error: 'Invalid lifecycle action' }, { status: 400 });
    }

    const { data: updated, error: updErr } = await supabase
      .from('vip_battles')
      .update(patch)
      .eq('id', battleId)
      .select('*')
      .single();

    if (updErr) throw updErr;

    await supabase.from('battle_audit_logs').insert({
      battle_id: battleId,
      actor_user_id: adminUserId,
      event_type: `lifecycle_${action}`,
      payload: { extend_seconds: action === 'extend' ? extendSeconds : undefined },
    });

    return NextResponse.json({ ok: true, battle: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lifecycle update failed';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}