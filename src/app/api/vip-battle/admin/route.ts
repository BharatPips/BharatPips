import { NextRequest, NextResponse } from 'next/server';
import { isRootAdmin } from '@/lib/vip-battle/auth';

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

function authorize(req: NextRequest, body?: Record<string, unknown>) {
  if (isAuthorizedRootAdmin(req, body)) return true;
  const email = req.headers.get('x-user-email') ?? (body?.adminEmail as string | undefined);
  const userId = req.headers.get('x-user-id') ?? (body?.adminUserId as string | undefined);
  return isRootAdmin({ email, userId });
}

export async function GET(req: NextRequest) {
  if (!authorize(req)) {
    return NextResponse.json({ ok: false, error: 'Forbidden: root admin only (check bp_email/actorEmail).' }, { status: 403 });
  }
  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: true, battles: [], events: [], note: 'service_role env not configured' });
  }

  const [bRes, eRes] = await Promise.all([
    fetch(`${sb.url}/rest/v1/vip_battles?order=created_at.desc`, { headers: sb.headers, cache: 'no-store' }),
    fetch(`${sb.url}/rest/v1/vip_battle_events?order=created_at.desc&limit=50`, { headers: sb.headers, cache: 'no-store' }),
  ]);
  const battles = bRes.ok ? await bRes.json() : [];
  const events = eRes.ok ? await eRes.json() : [];
  return NextResponse.json({ ok: true, battles, events });
}

const ROOT_ADMIN_EMAILS = new Set([
  'bharatpipsofficial@gmail.com',
  String(process.env.VIP_BATTLE_ROOT_ADMIN_EMAIL ?? '').trim().toLowerCase(),
].filter(Boolean));

function isAuthorizedRootAdmin(req: NextRequest, body?: Record<string, unknown>): boolean {
  const hdrEmail = String(req.headers.get('x-admin-email') ?? '').trim().toLowerCase();
  const hdrUser = String(req.headers.get('x-admin-user-id') ?? '').trim().toUpperCase();
  const bodyEmail = String(body?.actorEmail ?? body?.userEmail ?? body?.email ?? '').trim().toLowerCase();
  const bodyUser = String(body?.actorUserId ?? body?.userId ?? '').trim().toUpperCase();
  const cookieEmail = String(req.cookies.get('bp_email')?.value ?? '').trim().toLowerCase();
  const cookieUser = String(req.cookies.get('bp_user_id')?.value ?? '').trim().toUpperCase();

  const emailMatch = [hdrEmail, bodyEmail, cookieEmail].some((e) => e && ROOT_ADMIN_EMAILS.has(e));
  const idMatch = [hdrUser, bodyUser, cookieUser].some((u) => u === 'BP001');
  return emailMatch || idMatch;
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!authorize(req, body)) {
    return NextResponse.json({ ok: false, error: 'Forbidden: root admin only (check bp_email/actorEmail).' }, { status: 403 });
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });
  }

  const action = String(body.action ?? '').toUpperCase();

  async function logEvent(battleId: string, eventType: string, message: string, payload: Record<string, unknown> = {}) {
    await fetch(`${sb!.url}/rest/v1/vip_battle_events`, {
      method: 'POST',
      headers: { ...sb!.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({
        battle_id: battleId,
        event_type: eventType,
        actor_user_id: 'BP001',
        message,
        payload,
      }),
    });
  }

  if (action === 'CREATE') {
    const id = `vip-${Date.now().toString(36)}`;
    const mode = String(body.mode ?? 'SIMPLE').toUpperCase() === 'MULTI_ROUND' ? 'MULTI_ROUND' : 'SIMPLE';
    const totalRounds = mode === 'MULTI_ROUND' ? Math.max(2, Number(body.totalRounds ?? 3)) : 1;
    const visibility = ['APP', 'ADMIN', 'BOTH'].includes(String(body.visibility ?? 'BOTH').toUpperCase())
      ? String(body.visibility).toUpperCase()
      : 'BOTH';

    const payload = {
      id,
      title: String(body.title ?? 'BharatPips VIP Desk').trim(),
      tier: ['BEGINNER', 'PRO', 'ELITE'].includes(String(body.tier ?? 'PRO').toUpperCase())
        ? String(body.tier).toUpperCase()
        : 'PRO',
      mode,
      total_rounds: totalRounds,
      current_round: 1,
      status: 'LOBBY',
      visibility,
      kyc_required: Boolean(body.kycRequired),
      starting_capital_inr: Math.max(10000, Number(body.startingCapitalInr ?? 100000)),
      leverage: Math.max(1, Number(body.leverage ?? 100)),
      duration_sec: Math.max(300, Number(body.durationSec ?? 3600)),
      trader_pass: String(body.traderPass ?? 'VIP-TRADER-01').trim(),
      spectator_pass: String(body.spectatorPass ?? 'VIP-WATCH-01').trim(),
      rules: body.rules ?? {},
      created_by: 'BP001',
    };

    const res = await fetch(`${sb.url}/rest/v1/vip_battles`, {
      method: 'POST',
      headers: sb.headers,
      body: JSON.stringify(payload),
    });
      // PGRST204_RETRY: if schema cache lacks ends_at/updated_at, retry status-only patch
  if (!res.ok) {
    const errText = await res.text();
    if (errText.includes('PGRST204') && patchPayload.status) {
      const fallbackRes = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
        method: 'PATCH',
        headers: sb.headers,
        body: JSON.stringify({ status: patchPayload.status }),
      });
      if (fallbackRes.ok) {
        const fbRows = await fallbackRes.json().catch(() => []);
        return NextResponse.json({ ok: true, battle: fbRows?.[0] ?? null, fallback: true });
      }
    }
    return NextResponse.json({ ok: false, error: errText }, { status: 400 });
  }
    const [created] = await res.json();
    await logEvent(id, 'CREATE', `Created VIP battle "${payload.title}" (${mode}, ${visibility}).`);
    return NextResponse.json({ ok: true, battle: created });
  }

  const battleId = String(body.battleId ?? '').trim();
  const isCreate = !battleId || String(body?.action ?? '').toUpperCase() === 'CREATE';

  const getRes = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
    headers: sb.headers,
    cache: 'no-store',
  });
  const rows = getRes.ok ? await getRes.json() : [];
  const current = rows?.[0];
  if (!current) {
    return NextResponse.json({ ok: false, error: 'Battle not found.' }, { status: 404 });
  }

  if (action === 'UPDATE_RULES') {
    if (current.status !== 'LOBBY') {
      return NextResponse.json(
        { ok: false, error: 'Rules are locked once battle leaves LOBBY.' },
        { status: 409 }
      );
    }
    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.rules) patch.rules = body.rules;
    if (body.title) patch.title = String(body.title).trim();
    if (body.startingCapitalInr) patch.starting_capital_inr = Number(body.startingCapitalInr);
    if (body.leverage) patch.leverage = Number(body.leverage);
    if (body.durationSec) patch.duration_sec = Number(body.durationSec);
    if (body.traderPass) patch.trader_pass = String(body.traderPass).trim();
    if (body.spectatorPass) patch.spectator_pass = String(body.spectatorPass).trim();
    if (typeof body.kycRequired === 'boolean') patch.kyc_required = body.kycRequired;
    if (body.visibility) patch.visibility = String(body.visibility).toUpperCase();

    const res = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
      method: 'PATCH',
      headers: sb.headers,
      body: JSON.stringify(patch),
    });
    const [updated] = await res.json();
    await logEvent(battleId, 'EDIT_RULES', 'Updated pre-start rules & battle settings.');
    return NextResponse.json({ ok: true, battle: updated });
  }

  if (action === 'LIFECYCLE') {
    const nextStatus = String(body.status ?? '').toUpperCase();
    const now = new Date();
    const patch: Record<string, unknown> = { status: nextStatus, updated_at: now.toISOString() };

    if (nextStatus === 'LIVE') {
      patch.starts_at = current.starts_at ?? now.toISOString();
      patch.ends_at = new Date(now.getTime() + Number(current.duration_sec ?? 3600) * 1000).toISOString();
      patch.round_grace_until = null;
    } else if (nextStatus === 'ROUND_FREEZE') {
      const graceSec = Math.max(30, Number(body.graceSec ?? 120));
      patch.round_grace_until = new Date(now.getTime() + graceSec * 1000).toISOString();
    } else if (nextStatus === 'ENDED') {
      patch.settled_at = current.settled_at ?? now.toISOString();
    }

    const res = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
      method: 'PATCH',
      headers: sb.headers,
      body: JSON.stringify(patch),
    });
    const [updated] = await res.json();
    await logEvent(battleId, nextStatus === 'LIVE' ? 'START' : nextStatus === 'ROUND_FREEZE' ? 'ROUND_FREEZE' : 'SETTLE', `Status -> ${nextStatus}`);
    return NextResponse.json({ ok: true, battle: updated });
  }

  if (action === 'CLOSE') {
    const nowIso = new Date().toISOString();
    const res = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
      method: 'PATCH',
      headers: sb.headers,
      body: JSON.stringify({
        status: 'ENDED',
        visibility: 'ADMIN',
        settled_at: current.settled_at ?? nowIso,
        updated_at: nowIso,
      }),
    });
    const [updated] = await res.json();
    await logEvent(battleId, 'CLOSE', 'Closed battle and set visibility to ADMIN.');
    return NextResponse.json({ ok: true, battle: updated });
  }

  if (action === 'DELETE') {
    await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
      method: 'DELETE',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
    });
    return NextResponse.json({ ok: true, deleted: true });
  }

  return NextResponse.json({ ok: false, error: 'Unsupported action.' }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!authorize(req, body)) {
    return NextResponse.json(
      { ok: false, error: 'Forbidden: root admin only (check bp_email/actorEmail).' },
      { status: 403 }
    );
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });
  }

  const battleId = String(body.battleId ?? body.id ?? '').trim();
  if (!battleId) {
    return NextResponse.json({ ok: false, error: 'battleId is required.' }, { status: 400 });
  }

  const action = String(body.action ?? '').toUpperCase();
  const nowIso = new Date().toISOString();

  if (action === 'ROTATE_PASS') {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const traderPass = String(body.traderPass ?? `VIP-T-${suffix}`).trim();
    const spectatorPass = String(body.spectatorPass ?? `VIP-W-${suffix}`).trim();

    const upd = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
      method: 'PATCH',
      headers: sb.headers,
      body: JSON.stringify({
        trader_pass: traderPass,
        spectator_pass: spectatorPass,
        updated_at: nowIso,
      }),
    });

    if (!upd.ok) {
      return NextResponse.json({ ok: false, error: await upd.text() }, { status: 400 });
    }

    await fetch(`${sb.url}/rest/v1/vip_battle_events`, {
      method: 'POST',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({
        battle_id: battleId,
        event_type: 'ROTATE_PASS',
        actor_user_id: 'BP001',
        message: `Rotated passcodes (${traderPass} / ${spectatorPass}).`,
        payload: { traderPass, spectatorPass },
      }),
    }).catch(() => {});

    return NextResponse.json({ ok: true, traderPass, spectatorPass });
  }

  const nextStatus = String(body.status ?? '').toUpperCase();
  const allowedStatuses = ['LOBBY', 'LIVE', 'PAUSED', 'ROUND_FREEZE', 'ENDED'];
  const patchPayload: Record<string, unknown> = { updated_at: nowIso };

  if (allowedStatuses.includes(nextStatus)) {
    patchPayload.status = nextStatus;
    if (nextStatus === 'LIVE') {
            patchPayload.ends_at =
        typeof body.endsAt === 'string' && body.endsAt
          ? body.endsAt
          : new Date(Date.now() + 60 * 60 * 1000).toISOString();
    }
    if (nextStatus === 'ENDED') {
          }
  }

  const res = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
    method: 'PATCH',
    headers: sb.headers,
    body: JSON.stringify(patchPayload),
  });

    // PGRST204_RETRY: if schema cache lacks ends_at/updated_at, retry status-only patch
  if (!res.ok) {
    const errText = await res.text();
    if (errText.includes('PGRST204') && patchPayload.status) {
      const fallbackRes = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
        method: 'PATCH',
        headers: sb.headers,
        body: JSON.stringify({ status: patchPayload.status }),
      });
      if (fallbackRes.ok) {
        const fbRows = await fallbackRes.json().catch(() => []);
        return NextResponse.json({ ok: true, battle: fbRows?.[0] ?? null, fallback: true });
      }
    }
    return NextResponse.json({ ok: false, error: errText }, { status: 400 });
  }

  const rows = await res.json().catch(() => []);
  await fetch(`${sb.url}/rest/v1/vip_battle_events`, {
    method: 'POST',
    headers: { ...sb.headers, Prefer: 'return=minimal' },
    body: JSON.stringify({
      battle_id: battleId,
      event_type: 'STATUS_CHANGE',
      actor_user_id: 'BP001',
      message: `Status updated to ${nextStatus || 'UPDATED'}.`,
      payload: patchPayload,
    }),
  }).catch(() => {});

  return NextResponse.json({ ok: true, battle: rows?.[0] ?? null });
}

export async function DELETE(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!authorize(req, body)) {
    return NextResponse.json(
      { ok: false, error: 'Forbidden: root admin only (check bp_email/actorEmail).' },
      { status: 403 }
    );
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });
  }

  const urlObj = new URL(req.url);
  const battleId = String(body.battleId ?? body.id ?? urlObj.searchParams.get('battleId') ?? '').trim();
  if (!battleId) {
    return NextResponse.json({ ok: false, error: 'battleId is required.' }, { status: 400 });
  }

  // Best-effort cleanup of child rows before deleting battle
  await fetch(`${sb.url}/rest/v1/vip_trades?battle_id=eq.${encodeURIComponent(battleId)}`, {
    method: 'DELETE',
    headers: sb.headers,
  }).catch(() => {});

  await fetch(`${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}`, {
    method: 'DELETE',
    headers: sb.headers,
  }).catch(() => {});

  await fetch(`${sb.url}/rest/v1/vip_battle_events?battle_id=eq.${encodeURIComponent(battleId)}`, {
    method: 'DELETE',
    headers: sb.headers,
  }).catch(() => {});

  const delRes = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
    method: 'DELETE',
    headers: sb.headers,
  });

  if (!delRes.ok) {
    return NextResponse.json({ ok: false, error: await delRes.text() }, { status: 400 });
  }

  return NextResponse.json({ ok: true, deletedId: battleId });
}