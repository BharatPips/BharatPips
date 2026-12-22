import { NextRequest, NextResponse } from 'next/server';
import { resolvePassRole } from '@/lib/vip-battle/auth';
import { evaluateBreach, type BattleRulesConfig, type OpenTradeSnapshot } from '@/lib/vip-battle/breach-engine';
import { computeRankBoard, type RankableParticipant } from '@/lib/vip-battle/rank-board';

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
  const userId = (req.nextUrl.searchParams.get('userId') ?? '').trim();
  const role = (req.nextUrl.searchParams.get('role') ?? '').trim().toUpperCase();

  if (!battleId) {
    return NextResponse.json({ ok: false, error: 'battleId is required.' }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });
  }

  const [bRes, pRes, eRes] = await Promise.all([
    fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, { headers: sb.headers, cache: 'no-store' }),
    const existingRes = await fetch(
      `${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}&role=eq.${resolvedRole}`,
      { headers: sb.headers, cache: 'no-store' }
    );
    const existingRows = existingRes.ok ? await existingRes.json() : [];
    fetch(`${sb.url}/rest/v1/vip_battle_events?battle_id=eq.${encodeURIComponent(battleId)}&order=created_at.desc&limit=30`, {
      headers: sb.headers,
      cache: 'no-store',
    }),
  ]);

  const battles = bRes.ok ? await bRes.json() : [];
  const battle = battles?.[0];
  if (!battle) {
    return NextResponse.json({ ok: false, error: 'Battle not found.' }, { status: 404 });
  }

  // Idempotent 00:00:00 settlement check
  if (battle.status === 'LIVE' && battle.ends_at && Date.parse(battle.ends_at) <= Date.now()) {
    const nowIso = new Date().toISOString();
    await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&settled_at=is.null`, {
      method: 'PATCH',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ status: 'ENDED', settled_at: nowIso, updated_at: nowIso }),
    });
    battle.status = 'ENDED';
    battle.settled_at = battle.settled_at ?? nowIso;
  }

  const participants = pRes.ok ? await pRes.json() : [];
  const events = eRes.ok ? await eRes.json() : [];

  const rankInput: RankableParticipant[] = participants.map((p: Record<string, unknown>) => ({
    userId: String(p.user_id),
    displayName: String(p.display_name ?? p.user_id),
    role: String(p.role) === 'SPECTATOR' ? 'SPECTATOR' : 'TRADER',
    balanceInr: Number(p.balance_inr ?? 0),
    equityInr: Number(p.equity_inr ?? 0),
    breached: Boolean(p.breached),
    breachedAt: (p.breached_at as string | null) ?? null,
  }));

  const leaderboard = computeRankBoard(rankInput);

  // Strict privacy: Trader can ONLY fetch their own trades; Spectator never gets raw open trades via this endpoint
  let ownTrades: unknown[] = [];
  if (role === 'TRADER' && userId) {
    const tRes = await fetch(
      `${sb.url}/rest/v1/vip_trades?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}&order=opened_at.desc`,
      { headers: sb.headers, cache: 'no-store' }
    );
    ownTrades = tRes.ok ? await tRes.json() : [];
  }

  const spectatorCount = participants.filter((p: Record<string, unknown>) => p.role === 'SPECTATOR').length;

  return NextResponse.json({
    ok: true,
    battle: {
      id: battle.id,
      title: battle.title,
      tier: battle.tier,
      mode: battle.mode,
      status: battle.status,
      kyc_required: battle.kyc_required,
      starting_capital_inr: battle.starting_capital_inr,
      leverage: battle.leverage,
      current_round: battle.current_round,
      total_rounds: battle.total_rounds,
      round_grace_until: battle.round_grace_until,
      starts_at: battle.starts_at,
      ends_at: battle.ends_at,
      settled_at: battle.settled_at,
      rules: battle.rules,
    },
    leaderboard,
    spectatorCount,
    ownTrades,
    events,
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? '').toUpperCase();
  const battleId = String(body.battleId ?? '').trim();
  const userId = String(body.userId ?? '').trim();
  const displayName = String(body.displayName ?? userId).trim();

  if (!battleId || !userId) {
    return NextResponse.json({ ok: false, error: 'battleId and userId are required.' }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing.' }, { status: 500 });
  }

  const bRes = await fetch(`${sb.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, {
    headers: sb.headers,
    cache: 'no-store',
  });
  const battles = bRes.ok ? await bRes.json() : [];
  const battle = battles?.[0];
  if (!battle) {
    return NextResponse.json({ ok: false, error: 'Battle not found.' }, { status: 404 });
  }

  // 1) JOIN via separate passcodes (no auto-conversion on breach)
  if (action === 'JOIN') {
    const passcode = String(body.passcode ?? '').trim();
    const reqEmail = String(body.userEmail ?? '').trim().toLowerCase();
    const isRootAdminSpectator =
      String(body.asSpectator ?? '').toLowerCase() === 'true' ||
      (body.asSpectator === true && (userId.toUpperCase() === 'BP001' || reqEmail === 'bharatpipsofficial@gmail.com'));
        const existingRes = await fetch(
      `${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}`,
      { headers: sb.headers, cache: 'no-store' }
    );
    const existingRows = existingRes.ok ? await existingRes.json() : [];
    const existing = Array.isArray(existingRows) ? existingRows[0] : null;
    const isRootAdmin = userId.toUpperCase() === 'BP001' || reqEmail === 'bharatpipsofficial@gmail.com';
    const requestedRole = String(body.requestedRole ?? '').toUpperCase();

    if (existing && !isRootAdmin) {
      return NextResponse.json({
        ok: true,
        alreadyJoined: true,
        role: existing.role,
        participant: existing,
        battle,
      });
    }
        const resolvedRole = isRootAdmin && (requestedRole === 'TRADER' || requestedRole === 'SPECTATOR')
      ? requestedRole
      : existing?.role
      ? String(existing.role)
      :
      isRootAdminSpectator && (userId.toUpperCase() === 'BP001' || reqEmail === 'bharatpipsofficial@gmail.com')
        ? 'SPECTATOR'
        : resolvePassRole(passcode, String(battle.trader_pass ?? ''), String(battle.spectator_pass ?? ''));
    if (!resolvedRole) {
      return NextResponse.json({ ok: false, error: 'Invalid passcode.' }, { status: 401 });
    }

    if (resolvedRole === 'TRADER' && battle.kyc_required && !body.kycVerified) {
      return NextResponse.json({ ok: false, error: 'KYC verification required for this battle.' }, { status: 403 });
    }
    const existingRes = await fetch(
      ${sb.url}/rest/v1/vip_participants?battle_id=eq.&user_id=eq.&role=eq.,
      { headers: sb.headers, cache: 'no-store' }
    );
    const existingRows = existingRes.ok ? await existingRes.json() : [];
    let participant = existingRows?.[0];

    if (!participant) {
      const cap = Number(battle.starting_capital_inr ?? 100000);
      const createRes = await fetch(`${sb.url}/rest/v1/vip_participants`, {
        method: 'POST',
        headers: sb.headers,
        body: JSON.stringify({
          battle_id: battleId,
          user_id: userId,
          display_name: displayName,
          role: resolvedRole,
          balance_inr: resolvedRole === 'TRADER' ? cap : 0,
          equity_inr: resolvedRole === 'TRADER' ? cap : 0,
        }),
      });
      if (!createRes.ok) {
        return NextResponse.json({ ok: false, error: await createRes.text() }, { status: 400 });
      }
      const [created] = await createRes.json();
      participant = created;

      await fetch(`${sb.url}/rest/v1/vip_battle_events`, {
        method: 'POST',
        headers: { ...sb.headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          battle_id: battleId,
          event_type: 'JOIN',
          actor_user_id: userId,
          message: `${displayName} joined as ${resolvedRole}.`,
        }),
      });
    }

    return NextResponse.json({ ok: true, role: resolvedRole, participant });
  }

  // Verify trader participant for trading actions
  const pRes = await fetch(
    `${sb.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}&role=eq.TRADER`,
    { headers: sb.headers, cache: 'no-store' }
  );
  const pRows = pRes.ok ? await pRes.json() : [];
  const trader = pRows?.[0];
  if (!trader) {
    return NextResponse.json(
      { ok: false, error: 'Forbidden: Spectator or non-trader session cannot trade.' },
      { status: 403 }
    );
  }

  if (trader.breached) {
    return NextResponse.json(
      { ok: false, error: 'Trading locked: account is BREACHED. Re-enter with Spectator Pass to watch.' },
      { status: 409 }
    );
  }

  if (battle.status !== 'LIVE') {
    return NextResponse.json(
      { ok: false, error: `Trading locked: battle status is ${battle.status}.` },
      { status: 409 }
    );
  }

  if (battle.ends_at && Date.parse(battle.ends_at) <= Date.now()) {
    return NextResponse.json({ ok: false, error: 'Battle timer reached 00:00:00.' }, { status: 409 });
  }

  // 2) OPEN_TRADE
  if (action === 'OPEN_TRADE') {
    const symbol = String(body.symbol ?? 'XAUUSD').trim().toUpperCase();
    const side = String(body.side ?? 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
    const lotSize = Math.max(0.01, Number(body.lotSize ?? 0.1));
    const entryPrice = Number(body.entryPrice ?? 0);
    const battleLeverage = Math.max(1, Number(battle.leverage ?? 100));
    const slPrice = body.slPrice != null ? Number(body.slPrice) : null;
    const tpPrice = body.tpPrice != null ? Number(body.tpPrice) : null;

    if (!entryPrice || Number.isNaN(entryPrice)) {
      return NextResponse.json({ ok: false, error: 'Valid entryPrice required.' }, { status: 400 });
    }

    const rules = (battle.rules ?? {}) as BattleRulesConfig;
    const graceSec = Math.max(0, Number(rules.slGraceSec ?? 180));
    const graceDeadline = slPrice == null ? new Date(Date.now() + graceSec * 1000).toISOString() : null;

    const tradeRes = await fetch(`${sb.url}/rest/v1/vip_trades`, {
      method: 'POST',
      headers: sb.headers,
      body: JSON.stringify({
        battle_id: battleId,
        participant_id: trader.id,
        user_id: userId,
        symbol,
        side,
        lot_size: lotSize,
        leverage: battleLeverage,
        entry_price: entryPrice,
        sl_price: slPrice,
        tp_price: tpPrice,
        sl_grace_deadline: graceDeadline,
        status: 'OPEN',
      }),
    });
    if (!tradeRes.ok) {
      return NextResponse.json({ ok: false, error: await tradeRes.text() }, { status: 400 });
    }
    const [trade] = await tradeRes.json();

    // Evaluate breach rules right after opening
    const openRes = await fetch(
      `${sb.url}/rest/v1/vip_trades?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}&status=eq.OPEN`,
      { headers: sb.headers, cache: 'no-store' }
    );
    const openRows = openRes.ok ? await openRes.json() : [];
    const snapshots: OpenTradeSnapshot[] = openRows.map((t: Record<string, unknown>) => ({
      id: String(t.id),
      symbol: String(t.symbol),
      side: String(t.side) === 'SELL' ? 'SELL' : 'BUY',
      lotSize: Number(t.lot_size ?? 0),
      hasStopLoss: t.sl_price != null,
      openedAtMs: Date.parse(String(t.opened_at ?? new Date().toISOString())),
      floatingPnlInr: Number(t.floating_pnl_inr ?? 0),
    }));

    const decision = evaluateBreach({
      participantId: String(trader.id),
      alreadyBreached: Boolean(trader.breached),
      startingCapitalInr: Number(battle.starting_capital_inr ?? 100000),
      balanceInr: Number(trader.balance_inr ?? 100000),
      equityInr: Number(trader.equity_inr ?? 100000),
      rolling24hLossInr: Math.max(0, Number(battle.starting_capital_inr ?? 100000) - Number(trader.equity_inr ?? 100000)),
      currentRound: Number(battle.current_round ?? 1),
      nowMs: Date.now(),
      rules,
      openTrades: snapshots,
    });

    if (decision.shouldBreach) {
      const nowIso = decision.breachedAtIso ?? new Date().toISOString();
      await fetch(
        `${sb.url}/rest/v1/vip_trades?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}&status=eq.OPEN`,
        {
          method: 'PATCH',
          headers: { ...sb.headers, Prefer: 'return=minimal' },
          body: JSON.stringify({ status: 'CLOSED', close_reason: 'BREACH_AUTO_CLOSE', floating_pnl_inr: 0, closed_at: nowIso }),
        }
      );
      await fetch(`${sb.url}/rest/v1/vip_participants?id=eq.${encodeURIComponent(String(trader.id))}`, {
        method: 'PATCH',
        headers: { ...sb.headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          breached: true,
          breached_at: nowIso,
          breach_reason: decision.reason,
          eliminated_round: decision.eliminatedRound,
          floating_pnl_inr: 0,
          open_trades_count: 0,
          balance_inr: decision.frozenBalanceInr,
          equity_inr: decision.frozenEquityInr,
          updated_at: nowIso,
        }),
      });
      await fetch(`${sb.url}/rest/v1/vip_battle_events`, {
        method: 'POST',
        headers: { ...sb.headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          battle_id: battleId,
          event_type: 'BREACH',
          actor_user_id: userId,
          message: `${displayName} BREACHED (${decision.reason}).`,
        }),
      });
      return NextResponse.json({ ok: true, trade, breached: true, reason: decision.reason });
    }

    await fetch(`${sb.url}/rest/v1/vip_participants?id=eq.${encodeURIComponent(String(trader.id))}`, {
      method: 'PATCH',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ open_trades_count: openRows.length, updated_at: new Date().toISOString() }),
    });

    return NextResponse.json({ ok: true, trade, breached: false });
  }

  // 3) CLOSE_TRADE
  if (action === 'CLOSE_TRADE') {
    const tradeId = String(body.tradeId ?? '').trim();
    const closePrice = Number(body.closePrice ?? 0);
    const realizedPnlInr = Number(body.realizedPnlInr ?? 0);
    const nowIso = new Date().toISOString();

    await fetch(`${sb.url}/rest/v1/vip_trades?id=eq.${encodeURIComponent(tradeId)}&user_id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({
        status: 'CLOSED',
        close_price: closePrice,
        close_reason: 'MANUAL',
        realized_pnl_inr: realizedPnlInr,
        floating_pnl_inr: 0,
        closed_at: nowIso,
      }),
    });

    const nextBalance = Number((Number(trader.balance_inr ?? 0) + realizedPnlInr).toFixed(2));
    const wins = Number(trader.wins ?? 0) + (realizedPnlInr > 0 ? 1 : 0);
    const losses = Number(trader.losses ?? 0) + (realizedPnlInr < 0 ? 1 : 0);

    await fetch(`${sb.url}/rest/v1/vip_participants?id=eq.${encodeURIComponent(String(trader.id))}`, {
      method: 'PATCH',
      headers: { ...sb.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({
        balance_inr: nextBalance,
        equity_inr: nextBalance,
        realized_pnl_inr: Number((Number(trader.realized_pnl_inr ?? 0) + realizedPnlInr).toFixed(2)),
        floating_pnl_inr: 0,
        closed_trades_count: Number(trader.closed_trades_count ?? 0) + 1,
        wins,
        losses,
        updated_at: nowIso,
      }),
    });

    return NextResponse.json({ ok: true, closed: true });
  }

  return NextResponse.json({ ok: false, error: 'Unsupported action.' }, { status: 400 });
}