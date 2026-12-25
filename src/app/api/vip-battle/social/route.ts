import { NextRequest, NextResponse } from 'next/server';
import { getVipSupabase, vipMemoryStore } from '@/lib/vip-battle/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const battleId = req.nextUrl.searchParams.get('battleId') ?? '';
  const userId = req.nextUrl.searchParams.get('userId') ?? '';
  const sb = getVipSupabase();

  let messages: Array<Record<string, any>> = [];
  let history: Array<Record<string, any>> = [];

  if (sb) {
    if (battleId) {
      const { data } = await sb
        .from('vip_battle_messages')
        .select('*')
        .eq('battle_id', battleId)
        .order('created_at', { ascending: true })
        .limit(100);
      if (Array.isArray(data)) messages = data;
    }
    if (userId) {
      const { data } = await sb
        .from('vip_battle_history')
        .select('*')
        .eq('user_id', userId)
        .order('settled_at', { ascending: false })
        .limit(30);
      if (Array.isArray(data)) history = data;
    }
  }

  if (battleId && messages.length === 0) {
    messages = vipMemoryStore.messages.filter((m) => String(m.battle_id) === battleId);
  }
  if (userId && history.length === 0) {
    history = vipMemoryStore.history.filter((h) => String(h.user_id) === userId);
  }

  return NextResponse.json({ ok: true, messages, history });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const battleId = String(body.battleId ?? '').trim();
  const message = String(body.message ?? '').trim();
  if (!battleId || !message) {
    return NextResponse.json({ ok: false, error: 'Battle ID and message required' }, { status: 400 });
  }

  const row = {
    id: 'msg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
    battle_id: battleId,
    sender_id: String(body.senderId ?? 'USER'),
    sender_name: String(body.senderName ?? 'Participant'),
    sender_role: String(body.senderRole ?? 'TRADER').toUpperCase(),
    message: message.slice(0, 1000),
    created_at: new Date().toISOString(),
  };

  const sb = getVipSupabase();
  if (sb) {
    const { data, error } = await sb.from('vip_battle_messages').insert(row).select('*').single();
    if (!error && data) return NextResponse.json({ ok: true, message: data });
  }

  vipMemoryStore.messages.push(row);
  return NextResponse.json({ ok: true, message: row });
}