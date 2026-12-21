import type { SupabaseClient } from '@supabase/supabase-js';

export async function setBattleVisibility(
  db: SupabaseClient,
  battleId: string,
  adminUserId: string,
  visibility: 'admin' | 'app_and_admin'
) {
  const { data, error } = await db
    .from('vip_battles')
    .update({ visibility, updated_at: new Date().toISOString() })
    .eq('id', battleId)
    .select('*')
    .single();

  if (error) throw error;

  await db.from('battle_audit_logs').insert({
    battle_id: battleId,
    actor_user_id: adminUserId,
    event_type: 'visibility_changed',
    payload: { visibility },
  });

  return data;
}

export async function approveLateJoinRequest(
  db: SupabaseClient,
  params: { requestId: string; adminUserId: string; passCode: string; seatLabel?: string }
) {
  const { data: req, error: reqErr } = await db
    .from('battle_join_requests')
    .select('*')
    .eq('id', params.requestId)
    .eq('status', 'pending')
    .single();

  if (reqErr || !req) throw new Error('Pending join request not found');

  const { data: battle, error: battleErr } = await db
    .from('vip_battles')
    .select('id, status, starting_capital_inr')
    .eq('id', req.battle_id)
    .single();

  if (battleErr || !battle) throw new Error('Battle not found');

  const isLateJoin = battle.status === 'live' || battle.status === 'paused' || battle.status === 'frozen';
  const startCap = Number(battle.starting_capital_inr);

  await db.from('battle_participants').upsert(
    {
      battle_id: req.battle_id,
      user_id: req.user_id,
      role: req.requested_role,
      pass_code: params.passCode,
      seat_label: params.seatLabel ?? null,
      is_late_join: isLateJoin,
      starting_capital_inr: startCap,
      cash_balance_inr: startCap,
      peak_capital_inr: startCap,
      floor_capital_inr: startCap,
      is_kicked: false,
    },
    { onConflict: 'battle_id,user_id,role' }
  );

  await db
    .from('battle_join_requests')
    .update({
      status: 'approved',
      reviewed_by: params.adminUserId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', req.id);

  await db.from('battle_audit_logs').insert({
    battle_id: req.battle_id,
    actor_user_id: params.adminUserId,
    event_type: 'join_request_approved',
    payload: { request_id: req.id, user_id: req.user_id, role: req.requested_role, is_late_join: isLateJoin },
  });

  return { ok: true, is_late_join: isLateJoin, starting_capital_inr: startCap };
}