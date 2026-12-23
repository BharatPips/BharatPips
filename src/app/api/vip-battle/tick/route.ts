import { NextRequest, NextResponse } from 'next/server';
import { getVipSupabase } from '@/lib/vip-battle/db';
import { MAX_SL_STRIKES, SETTLEMENT_LOCK_SECONDS, SL_GRACE_SECONDS } from '@/lib/vip-battle/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const battleId = String(body.battleId ?? '').trim();
  const sb = getVipSupabase();
  if (!sb || !battleId) return NextResponse.json({ ok: true, skipped: true });

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const { data: battle } = await sb.from('vip_battles').select('*').eq('id', battleId).maybeSingle();
  if (!battle) return NextResponse.json({ ok: false, error: 'Battle not found' }, { status: 404 });

  const endsMs = battle.ends_at ? Date.parse(String(battle.ends_at)) : 0;
  const lockMs = battle.lock_ends_at ? Date.parse(String(battle.lock_ends_at)) : 0;

  if (battle.status === 'LIVE' && endsMs > 0 && nowMs >= endsMs) {
    await sb.from('vip_trades').update({ status: 'CLOSED', closed_at: nowIso, closed_reason: 'AUTO_CLOSE_EXPIRY' }).eq('battle_id', battleId).eq('status', 'OPEN');
    await sb.from('vip_battles').update({ status: 'LOCKING', lock_ends_at: new Date(nowMs + SETTLEMENT_LOCK_SECONDS * 1000).toISOString() }).eq('id', battleId);
  } else if (battle.status === 'LOCKING' && lockMs > 0 && nowMs >= lockMs) {
    await sb.from('vip_battles').update({ status: 'ENDED', ended_at: nowIso, settled_at: nowIso }).eq('id', battleId);
  }

  const { data: openNoSl } = await sb
    .from('vip_trades')
    .select('id,user_id,sl_strikes,sl_grace_deadline')
    .eq('battle_id', battleId)
    .eq('status', 'OPEN')
    .is('stop_loss', null);

  let strikesAdded = 0;
  for (const tr of openNoSl ?? []) {
    const dl = tr.sl_grace_deadline ? Date.parse(String(tr.sl_grace_deadline)) : 0;
    if (dl > 0 && nowMs >= dl) {
      const nextStrikes = Number(tr.sl_strikes ?? 0) + 1;
      strikesAdded += 1;
      await sb
        .from('vip_trades')
        .update({
          sl_strikes: nextStrikes,
          sl_grace_deadline: new Date(nowMs + SL_GRACE_SECONDS * 1000).toISOString(),
        })
        .eq('id', tr.id);

      await sb
        .from('vip_battle_participants')
        .update({
          sl_strikes: nextStrikes,
          breached: nextStrikes >= MAX_SL_STRIKES,
          breach_reason: nextStrikes >= MAX_SL_STRIKES ? '3_SL_STRIKES' : null,
        })
        .eq('battle_id', battleId)
        .eq('user_id', tr.user_id);
    }
  }

  return NextResponse.json({ ok: true, strikesAdded });
}