import { NextRequest, NextResponse } from 'next/server';
import { getVipSupabase, vipMemoryStore } from '@/lib/vip-battle/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const battleId = req.nextUrl.searchParams.get('battleId') ?? '';
  const sb = getVipSupabase();
  let battle: Record<string, any> | null = null;
  let leaderboard: Array<Record<string, any>> = [];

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
  }

  if (!battle && battleId) {
    battle = vipMemoryStore.battles.find((b) => String(b.id) === battleId) ?? null;
  }

  return NextResponse.json({ ok: true, battle, leaderboard });
}