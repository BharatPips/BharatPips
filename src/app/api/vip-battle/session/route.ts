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

function resolvePassRole(
  passcode: string,
  traderPass: string,
  spectatorPass: string
): 'TRADER' | 'SPECTATOR' | null {
  const code = passcode.trim();
  if (!code) return null;
  if (traderPass && code === traderPass.trim()) return 'TRADER';
  if (spectatorPass && code === spectatorPass.trim()) return 'SPECTATOR';
  return null;
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });
  }

  const action = String(body.action ?? 'JOIN').toUpperCase();
  const battleId = String(body.battleId ?? '').trim();
  const userId = String(body.userId ?? '').trim().toUpperCase();
  const userEmail = String(body.userEmail ?? '').trim().toLowerCase();
  const displayName = String(body.displayName ?? userId).trim() || userId;
  const passcode = String(body.passcode ?? '').trim();

  if (!battleId) {
    return NextResponse.json({ ok: false, error: 'battleId is required.' }, { status: 400 });
  }

  const bRes = await fetch(
    `${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`,
    { headers: sb.headers, cache: 'no-store' }
  );
  const battles = bRes.ok ? await bRes.json() : [];
  const battle = battles?.[0];
  if (!battle) {
    return NextResponse.json({ ok: false, error: 'Battle not found.' }, { status: 404 });
  }

  const isRootAdmin =
    userId === 'BP001' || userEmail === 'bharatpipsofficial@gmail.com';

  if (action === 'JOIN') {
    if (!userId) {
      return NextResponse.json({ ok: false, error: 'userId is required.' }, { status: 400 });
    }

    const existingRes = await fetch(
      `${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}`,
      { headers: sb.headers, cache: 'no-store' }
    );
    const existingRows = existingRes.ok ? await existingRes.json() : [];
    const existing = Array.isArray(existingRows) ? existingRows[0] : null;

    const requestedRole = String(body.requestedRole ?? '').toUpperCase();
    const asSpectator = body.asSpectator === true || String(body.asSpectator ?? '').toLowerCase() === 'true';

    let role: 'TRADER' | 'SPECTATOR' | null = null;
    if (isRootAdmin && (requestedRole === 'TRADER' || requestedRole === 'SPECTATOR' || asSpectator)) {
      role = requestedRole === 'TRADER' ? 'TRADER' : 'SPECTATOR';
    } else if (existing?.role === 'TRADER' || existing?.role === 'SPECTATOR') {
      role = existing.role;
    } else {
      role = resolvePassRole(
        passcode,
        String(battle.trader_pass ?? ''),
        String(battle.spectator_pass ?? '')
      );
    }

    if (!role) {
      return NextResponse.json({ ok: false, error: 'Invalid passcode.' }, { status: 401 });
    }

    if (role === 'TRADER' && battle.kyc_required && !isRootAdmin && !body.kycVerified) {
      return NextResponse.json({ ok: false, error: 'KYC verification required for this battle.' }, { status: 403 });
    }

    let participant = existing;
    if (!participant) {
      const cap = Number(battle.starting_capital_inr ?? 100000);
      const createRes = await fetch(`${sb.url}/rest/v1/vip_participants`, {
        method: 'POST',
        headers: sb.headers,
        body: JSON.stringify({
          battle_id: battleId,
          user_id: userId,
          display_name: displayName,
          role,
          balance_inr: cap,
          equity_inr: cap,
          realized_pnl_inr: 0,
          floating_pnl_inr: 0,
          breached: false,
        }),
      });
      const created = createRes.ok ? await createRes.json() : [];
      participant = created?.[0] ?? null;
    }

    return NextResponse.json({
      ok: true,
      alreadyJoined: Boolean(existing),
      role,
      participant,
      battle,
    });
  }

  if (action === 'OPEN_TRADE') {
    if (String(battle.status) !== 'LIVE') {
      return NextResponse.json(
        { ok: false, error: `Trading locked: battle status is ${battle.status}.` },
        { status: 409 }
      );
    }

    const pRes = await fetch(
      `${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}`,
      { headers: sb.headers, cache: 'no-store' }
    );
    const pRows = pRes.ok ? await pRes.json() : [];
    const participant = pRows?.[0];
    if (!participant) {
      return NextResponse.json({ ok: false, error: 'Join battle first.' }, { status: 403 });
    }
    if (String(participant.role) !== 'TRADER') {
      return NextResponse.json({ ok: false, error: 'Spectators cannot execute trades.' }, { status: 403 });
    }
    if (participant.breached) {
      return NextResponse.json({ ok: false, error: 'Account breached; trading locked.' }, { status: 409 });
    }

    const side = String(body.side ?? 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
    const symbol = String(body.symbol ?? 'BTCUSDT').trim().toUpperCase();
    const lotSize = Math.max(0.01, Number(body.lotSize ?? 0.1));
    const entryPrice = Number(body.entryPrice ?? 0);
    const battleLeverage = Math.max(1, Number(battle.leverage ?? 100));

    const ins = await fetch(`${sb.url}/rest/v1/vip_trades`, {
      method: 'POST',
      headers: sb.headers,
      body: JSON.stringify({
        battle_id: battleId,
        user_id: userId,
        symbol,
        side,
        lot_size: lotSize,
        leverage: battleLeverage,
        entry_price: entryPrice,
        stop_loss: body.stopLoss != null ? Number(body.stopLoss) : null,
        take_profit: body.takeProfit != null ? Number(body.takeProfit) : null,
        status: 'OPEN',
      }),
    });

    if (!ins.ok) {
      return NextResponse.json({ ok: false, error: await ins.text() }, { status: 400 });
    }

    const trades = await ins.json();
    return NextResponse.json({ ok: true, trade: trades?.[0] ?? null });
  }

  return NextResponse.json({ ok: false, error: 'Unsupported action.' }, { status: 400 });
}