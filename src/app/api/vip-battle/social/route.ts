import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return {
    url,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
  };
}

export async function GET(req: NextRequest) {
  const battleId = (req.nextUrl.searchParams.get('battleId') ?? '').trim();
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });

  const bRes = await fetch(
    `${sb.url}/rest/v1/vip_battles?visibility=in.(APP,BOTH)&order=created_at.desc`,
    { headers: sb.headers, cache: 'no-store' }
  );
  const battles = bRes.ok ? await bRes.json() : [];

  const pRes = await fetch(`${sb.url}/rest/v1/vip_participants`, { headers: sb.headers, cache: 'no-store' });
  const participants = pRes.ok ? await pRes.json() : [];

  const enrichedBattles = battles.map((b: Record<string, unknown>) => {
    const rows = participants.filter((p: Record<string, unknown>) => p.battle_id === b.id);
    return {
      id: b.id,
      title: b.title,
      tier: b.tier,
      mode: b.mode,
      status: b.status,
      visibility: b.visibility,
      kyc_required: b.kyc_required,
      starting_capital_inr: b.starting_capital_inr,
      leverage: b.leverage,
      traderCount: rows.filter((r: Record<string, unknown>) => r.role === 'TRADER').length,
      spectatorCount: rows.filter((r: Record<string, unknown>) => r.role === 'SPECTATOR').length,
      participants: rows.map((r: Record<string, unknown>) => ({
        userId: r.user_id,
        displayName: r.display_name,
        role: r.role,
        breached: r.breached,
      })),
    };
  });

  const targetId = battleId || String(enrichedBattles[0]?.id ?? '');
  let requests: unknown[] = [];
  let messages: unknown[] = [];
  if (targetId) {
    const [rRes, mRes] = await Promise.all([
      fetch(`${sb.url}/rest/v1/vip_battle_requests?battle_id=eq.${encodeURIComponent(targetId)}&order=created_at.desc&limit=40`, {
        headers: sb.headers,
        cache: 'no-store',
      }),
      fetch(`${sb.url}/rest/v1/vip_battle_messages?battle_id=eq.${encodeURIComponent(targetId)}&order=created_at.desc&limit=60`, {
        headers: sb.headers,
        cache: 'no-store',
      }),
    ]);
    requests = rRes.ok ? await rRes.json() : [];
    messages = mRes.ok ? await mRes.json() : [];
  }

  return NextResponse.json({ ok: true, battles: enrichedBattles, activeBattleId: targetId, requests, messages });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const sb = getSupabaseAdmin();
  if (!sb) return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });

  const action = String(body.action ?? '').toUpperCase();
  const battleId = String(body.battleId ?? '').trim();
  if (!battleId) return NextResponse.json({ ok: false, error: 'battleId required.' }, { status: 400 });

  if (action === 'SEND_REQUEST') {
    const fromUserId = String(body.fromUserId ?? '').trim();
    const toUserId = String(body.toUserId ?? '').trim();
    const note = String(body.note ?? '').trim().slice(0, 180);
    if (!fromUserId || !toUserId || fromUserId === toUserId) {
      return NextResponse.json({ ok: false, error: 'Valid sender and target user IDs required.' }, { status: 400 });
    }
    const res = await fetch(`${sb.url}/rest/v1/vip_battle_requests`, {
      method: 'POST',
      headers: sb.headers,
      body: JSON.stringify({ battle_id: battleId, from_user_id: fromUserId, to_user_id: toUserId, note }),
    });
    if (!res.ok) return NextResponse.json({ ok: false, error: await res.text() }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === 'RESPOND_REQUEST') {
    const requestId = String(body.requestId ?? '').trim();
    const status = String(body.status ?? '').toUpperCase();
    if (!['ACCEPTED', 'REJECTED'].includes(status)) {
      return NextResponse.json({ ok: false, error: 'Invalid status.' }, { status: 400 });
    }
    await fetch(`${sb.url}/rest/v1/vip_battle_requests?id=eq.${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ status }),
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'SEND_MSG') {
    const senderUserId = String(body.senderUserId ?? '').trim();
    const senderName = String(body.senderName ?? senderUserId).trim();
    const text = String(body.body ?? '').trim().slice(0, 300);
    if (!senderUserId || !text) {
      return NextResponse.json({ ok: false, error: 'Message body required.' }, { status: 400 });
    }
    const res = await fetch(`${sb.url}/rest/v1/vip_battle_messages`, {
      method: 'POST',
      headers: sb.headers,
      body: JSON.stringify({ battle_id: battleId, sender_user_id: senderUserId, sender_name: senderName, body: text }),
    });
    if (!res.ok) return NextResponse.json({ ok: false, error: await res.text() }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: 'Unsupported action.' }, { status: 400 });
}