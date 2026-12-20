import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerConfig } from "@/lib/coupons";

type VipRules = {
  dailyDrawdown?: { enabled: boolean; limitPct: number };
  maxDrawdown?: { enabled: boolean; limitPct: number };
  noHedging?: { enabled: boolean };
  maxLotSize?: { enabled: boolean; maxLot: number };
  maxOpenTrades?: { enabled: boolean; maxCount: number };
  requireSl?: { enabled: boolean };
};

async function sbFetch(url: string, headers: Record<string, string>, init?: RequestInit) {
  const res = await fetch(url, { ...init, headers: { ...headers, ...(init?.headers || {}) }, cache: "no-store" });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

// Idempotent settlement: ends battle, closes all RUNNING trades, freezes final_rank
async function settleBattleIfNeeded(
  cfg: { url: string; headers: Record<string, string> },
  battle: any
) {
  if (!battle || battle.status === "ENDED") return battle;
  const endsAtMs = battle.ends_at ? new Date(battle.ends_at).getTime() : 0;
  const isExpired = battle.status === "LIVE" && endsAtMs > 0 && Date.now() >= endsAtMs;
  if (!isExpired) return battle;

  const battleId = String(battle.id);
  const nowIso = new Date().toISOString();

  // 1. Atomic mark ENDED only if not already settled
  await sbFetch(
    `${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&settled_at=is.null`,
    cfg.headers,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ status: "ENDED", settled_at: nowIso }),
    }
  );

  // 2. Close all remaining RUNNING trades at last known state
  await sbFetch(
    `${cfg.url}/rest/v1/vip_trades?battle_id=eq.${encodeURIComponent(battleId)}&status=eq.RUNNING`,
    cfg.headers,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        status: "CLOSED",
        close_reason: "TIME_UP",
        closed_at: nowIso,
      }),
    }
  );

  // 3. Freeze final_rank for TRADER participants (ACTIVE ranked above BREACHED, then by equity desc)
  const pRes = await sbFetch(
    `${cfg.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&role=eq.TRADER&select=id,status,equity`,
    cfg.headers
  );
  const traders = Array.isArray(pRes.data) ? pRes.data : [];
  traders.sort((a: any, b: any) => {
    if (a.status !== b.status) return a.status === "ACTIVE" ? -1 : 1;
    return Number(b.equity || 0) - Number(a.equity || 0);
  });

  for (let i = 0; i < traders.length; i++) {
    await sbFetch(
      `${cfg.url}/rest/v1/vip_participants?id=eq.${encodeURIComponent(traders[i].id)}`,
      cfg.headers,
      {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ final_rank: i + 1, open_trades_count: 0 }),
      }
    );
  }

  return { ...battle, status: "ENDED", settled_at: nowIso };
}

export async function GET(req: NextRequest) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return NextResponse.json({ ok: false, error: "Supabase config missing" }, { status: 200 });

  const battleId = (req.nextUrl.searchParams.get("battleId") || "").trim();
  const userId = (req.nextUrl.searchParams.get("userId") || "").trim();
  const isAdminReq = req.nextUrl.searchParams.get("isAdmin") === "1";

  // Single battle detail (leaderboard + trades)
  if (battleId) {
    const bRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&limit=1`,
      cfg.headers
    );
    const rawBattle = Array.isArray(bRes.data) ? bRes.data[0] : null;
    if (!rawBattle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });

    const battle = await settleBattleIfNeeded(cfg, rawBattle);

    const [pRes, tRes] = await Promise.all([
      sbFetch(
        `${cfg.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&order=equity.desc`,
        cfg.headers
      ),
      sbFetch(
        `${cfg.url}/rest/v1/vip_trades?battle_id=eq.${encodeURIComponent(battleId)}&order=opened_at.desc&limit=200`,
        cfg.headers
      ),
    ]);

    const participants = Array.isArray(pRes.data) ? pRes.data : [];
    const trades = Array.isArray(tRes.data) ? tRes.data : [];
    const me = userId ? participants.find((p: any) => String(p.user_id) === userId) || null : null;

    // Never leak passcodes to non-admin clients
    const { trader_pass, spectator_pass, ...safeBattle } = battle;

    return NextResponse.json(
      {
        ok: true,
        battle: safeBattle,
        me,
        participants,
        // Privacy: only Spectator or Ended battle sees all open trades; Trader sees own trades
        trades:
          me?.role === "SPECTATOR" || battle.status === "ENDED"
            ? trades
            : trades.filter((t: any) => String(t.user_id) === userId),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  // List all battles + user's joined memberships
  const bRes = await sbFetch(
    `${cfg.url}/rest/v1/vip_battles?order=created_at.desc&limit=50`,
    cfg.headers
  );
  const rawBattles = Array.isArray(bRes.data) ? bRes.data : [];
  const battles = [];
  for (const b of rawBattles) {
    const settled = await settleBattleIfNeeded(cfg, b);
    const { trader_pass, spectator_pass, ...safe } = settled;
    const vis = String(safe.visibility || "BOTH").toUpperCase();
    if (isAdminReq || vis !== "ADMIN") battles.push(safe);
  }

  let memberships: any[] = [];
  if (userId) {
    const mRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_participants?user_id=eq.${encodeURIComponent(userId)}&order=joined_at.desc`,
      cfg.headers
    );
    memberships = Array.isArray(mRes.data) ? mRes.data : [];
  }

  return NextResponse.json(
    { ok: true, battles, memberships, serverNow: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return NextResponse.json({ ok: false, error: "Supabase config missing" }, { status: 200 });

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || "").toUpperCase();

  // 1. ADMIN: Create VIP Battle
  if (action === "CREATE") {
    const title = String(body?.title || "").trim();
    const traderPass = String(body?.traderPass || "").trim();
    const spectatorPass = String(body?.spectatorPass || "").trim();
    if (!title || !traderPass || !spectatorPass) {
      return NextResponse.json({ ok: false, error: "Title, Trader Pass aur Spectator Pass zaroori hain" }, { status: 400 });
    }
    const payload = {
      title,
      trader_pass: traderPass,
      spectator_pass: spectatorPass,
      starting_capital: Math.max(100, Number(body?.startingCapital || 10000)),
      leverage: Math.max(1, Number(body?.leverage || 10)),
      duration_minutes: Math.max(1, Number(body?.durationMinutes || 30)),
      rules: body?.rules || {
        dailyDrawdown: { enabled: true, limitPct: 5 },
        maxDrawdown: { enabled: true, limitPct: 10 },
        noHedging: { enabled: true },
        maxLotSize: { enabled: false, maxLot: 1.0 },
        maxOpenTrades: { enabled: false, maxCount: 5 },
        requireSl: { enabled: false },
      },
      visibility: ["APP", "ADMIN", "BOTH"].includes(String(body?.visibility || "BOTH").toUpperCase()) ? String(body.visibility).toUpperCase() : "BOTH",
      status: "LOBBY",
      created_by: String(body?.adminId || "admin"),
    };
    const r = await sbFetch(`${cfg.url}/rest/v1/vip_battles`, cfg.headers, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    const created = Array.isArray(r.data) ? r.data[0] : r.data;
    return NextResponse.json({ ok: r.ok, battle: created });
  }

  // 2. ADMIN: Edit rules / config (only while LOBBY)
  if (action === "UPDATE_RULES") {
    const battleId = String(body?.battleId || "").trim();
    const bRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&limit=1`,
      cfg.headers
    );
    const battle = Array.isArray(bRes.data) ? bRes.data[0] : null;
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });
    if (battle.status !== "LOBBY") {
      return NextResponse.json({ ok: false, error: "Battle start hone ke baad rules edit nahi ho sakte" }, { status: 409 });
    }
    const patch: Record<string, any> = {};
    if (body?.title) patch.title = String(body.title).trim();
    if (body?.traderPass) patch.trader_pass = String(body.traderPass).trim();
    if (body?.spectatorPass) patch.spectator_pass = String(body.spectatorPass).trim();
    if (body?.startingCapital) patch.starting_capital = Math.max(100, Number(body.startingCapital));
    if (body?.leverage) patch.leverage = Math.max(1, Number(body.leverage));
    if (body?.durationMinutes) patch.duration_minutes = Math.max(1, Number(body.durationMinutes));
    if (body?.rules) patch.rules = body.rules;
    if (body?.visibility) patch.visibility = String(body.visibility).toUpperCase();

    await sbFetch(`${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, cfg.headers, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(patch),
    });
    return NextResponse.json({ ok: true });
  }

  // 3. ADMIN: Start Battle
  if (action === "START") {
    const battleId = String(body?.battleId || "").trim();
    const bRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&limit=1`,
      cfg.headers
    );
    const battle = Array.isArray(bRes.data) ? bRes.data[0] : null;
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });
    const now = Date.now();
    const endsAt = new Date(now + Number(battle.duration_minutes || 30) * 60_000).toISOString();
    await sbFetch(`${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, cfg.headers, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ status: "LIVE", starts_at: new Date(now).toISOString(), ends_at: endsAt }),
    });
    return NextResponse.json({ ok: true, endsAt });
  }

  // 4. ADMIN: Force End Battle (idempotent)
  if (action === "END") {
    const battleId = String(body?.battleId || "").trim();
    const bRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&limit=1`,
      cfg.headers
    );
    const battle = Array.isArray(bRes.data) ? bRes.data[0] : null;
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });
    const forced = { ...battle, ends_at: new Date(Date.now() - 1000).toISOString() };
    await settleBattleIfNeeded(cfg, forced);
    return NextResponse.json({ ok: true, status: "ENDED" });
  }

  // 5. USER: Join via Trader Pass or Spectator Pass (also allows BREACHED trader -> Spectator)
  if (action === "JOIN") {
    const battleId = String(body?.battleId || "").trim();
    const userId = String(body?.userId || "").trim();
    const displayName = String(body?.displayName || "Trader").trim();
    const pass = String(body?.passcode || "").trim();
    const wantedRole = String(body?.role || "TRADER").toUpperCase() === "SPECTATOR" ? "SPECTATOR" : "TRADER";

    if (!battleId || !userId || !pass) {
      return NextResponse.json({ ok: false, error: "Battle, userId aur passcode zaroori hain" }, { status: 400 });
    }

    const bRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&limit=1`,
      cfg.headers
    );
    const battle = Array.isArray(bRes.data) ? bRes.data[0] : null;
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });

    const expectedPass = wantedRole === "SPECTATOR" ? String(battle.spectator_pass) : String(battle.trader_pass);
    if (pass !== expectedPass) {
      return NextResponse.json({ ok: false, error: `Galat ${wantedRole === "SPECTATOR" ? "Spectator" : "Trader"} Passcode` }, { status: 403 });
    }

    const existingRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
      cfg.headers
    );
    const existing = Array.isArray(existingRes.data) ? existingRes.data[0] : null;

    // Breached trader can switch to Spectator using spectator_pass
    if (existing) {
      if (existing.role === "TRADER" && existing.status === "BREACHED" && wantedRole === "SPECTATOR") {
        await sbFetch(
          `${cfg.url}/rest/v1/vip_participants?id=eq.${encodeURIComponent(existing.id)}`,
          cfg.headers,
          { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ role: "SPECTATOR" }) }
        );
        return NextResponse.json({ ok: true, participant: { ...existing, role: "SPECTATOR" } });
      }
      return NextResponse.json({ ok: true, participant: existing });
    }

    const cap = Number(battle.starting_capital || 10000);
    const ins = await sbFetch(`${cfg.url}/rest/v1/vip_participants`, cfg.headers, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        battle_id: battleId,
        user_id: userId,
        display_name: displayName,
        role: wantedRole,
        status: "ACTIVE",
        day_start_equity: cap,
        balance: cap,
        equity: cap,
      }),
    });
    const participant = Array.isArray(ins.data) ? ins.data[0] : ins.data;
    return NextResponse.json({ ok: ins.ok, participant });
  }

  // 6. TRADER SYNC: Update live equity + run active rule-breach checks
  if (action === "SYNC") {
    const battleId = String(body?.battleId || "").trim();
    const userId = String(body?.userId || "").trim();
    const bRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}&limit=1`,
      cfg.headers
    );
    const rawBattle = Array.isArray(bRes.data) ? bRes.data[0] : null;
    if (!rawBattle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });

    const battle = await settleBattleIfNeeded(cfg, rawBattle);
    if (battle.status === "ENDED") {
      return NextResponse.json({ ok: false, ended: true, error: "Battle Ended — trading locked" }, { status: 409 });
    }

    const pRes = await sbFetch(
      `${cfg.url}/rest/v1/vip_participants?battle_id=eq.${encodeURIComponent(battleId)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
      cfg.headers
    );
    const p = Array.isArray(pRes.data) ? pRes.data[0] : null;
    if (!p) return NextResponse.json({ ok: false, error: "Not a participant" }, { status: 403 });
    if (p.role !== "TRADER" || p.status === "BREACHED") {
      return NextResponse.json({ ok: false, breached: p.status === "BREACHED", breachReason: p.breach_reason }, { status: 403 });
    }

    const rules: VipRules = battle.rules || {};
    const openTrades = Array.isArray(body?.openTrades) ? body.openTrades : [];
    const balance = Number(body?.balance ?? p.balance);
    const floatingPnl = Number(body?.floatingPnlInr ?? 0);
    const realizedPnl = Number(body?.realizedPnlInr ?? 0);
    const equity = Number((balance + floatingPnl).toFixed(2));
    const startCap = Math.max(1, Number(battle.starting_capital || 10000));
    const dayStartEq = Math.max(1, Number(p.day_start_equity || startCap));
    const pnlPct = Number((((equity - startCap) / startCap) * 100).toFixed(2));

    let breachReason: string | null = null;
    if (rules.maxDrawdown?.enabled) {
      const ddPct = ((startCap - equity) / startCap) * 100;
      if (ddPct >= Number(rules.maxDrawdown.limitPct || 10)) {
        breachReason = `Max Drawdown hit (${ddPct.toFixed(2)}% >= ${rules.maxDrawdown.limitPct}%)`;
      }
    }
    if (!breachReason && rules.dailyDrawdown?.enabled) {
      const dailyDd = ((dayStartEq - equity) / dayStartEq) * 100;
      if (dailyDd >= Number(rules.dailyDrawdown.limitPct || 5)) {
        breachReason = `Daily Drawdown hit (${dailyDd.toFixed(2)}% >= ${rules.dailyDrawdown.limitPct}%)`;
      }
    }
    if (!breachReason && rules.noHedging?.enabled) {
      const sidesBySym: Record<string, Set<string>> = {};
      for (const t of openTrades) {
        const sym = String(t.symbol || "");
        if (!sidesBySym[sym]) sidesBySym[sym] = new Set();
        sidesBySym[sym].add(String(t.side || ""));
        if (sidesBySym[sym].size > 1) {
          breachReason = `No Hedging violated on ${sym}`;
          break;
        }
      }
    }
    if (!breachReason && rules.maxLotSize?.enabled) {
      const maxLot = Number(rules.maxLotSize.maxLot || 1);
      const over = openTrades.find((t: any) => Number(t.lotSize || 0) > maxLot);
      if (over) breachReason = `Max Lot Size exceeded (${over.lotSize} > ${maxLot})`;
    }
    if (!breachReason && rules.maxOpenTrades?.enabled) {
      const maxCount = Number(rules.maxOpenTrades.maxCount || 5);
      if (openTrades.length > maxCount) {
        breachReason = `Max Open Trades exceeded (${openTrades.length} > ${maxCount})`;
      }
    }
    if (!breachReason && rules.requireSl?.enabled) {
      const SL_GRACE_MS = 180_000;
      const nowMs = Date.now();
      const noSl = openTrades.find((t: any) => {
        const hasSl = Number(t?.slPrice ?? t?.sl_price ?? 0) > 0;
        if (hasSl) return false;
        const rawOpened = t?.openedAt ?? t?.opened_at ?? t?.createdAt ?? t?.created_at;
        const openedMs = rawOpened ? new Date(rawOpened).getTime() : nowMs;
        const ageMs = Number.isFinite(openedMs) ? Math.max(0, nowMs - openedMs) : 0;
        return ageMs >= SL_GRACE_MS;
      });
      if (noSl) breachReason = `Stop Loss not set within 180s on ${noSl.symbol}`;
    }

    const nowIso = new Date().toISOString();
    await sbFetch(`${cfg.url}/rest/v1/vip_participants?id=eq.${encodeURIComponent(p.id)}`, cfg.headers, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        balance,
        floating_pnl_inr: floatingPnl,
        realized_pnl_inr: realizedPnl,
        equity,
        pnl_pct: pnlPct,
        open_trades_count: breachReason ? 0 : openTrades.length,
        ...(breachReason ? { status: "BREACHED", breach_reason: breachReason, breached_at: nowIso } : {}),
      }),
    });

    if (breachReason) {
      await sbFetch(
        `${cfg.url}/rest/v1/vip_trades?participant_id=eq.${encodeURIComponent(p.id)}&status=eq.RUNNING`,
        cfg.headers,
        {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status: "CLOSED", close_reason: "BREACH", closed_at: nowIso }),
        }
      );
      return NextResponse.json({ ok: false, breached: true, breachReason });
    }

    return NextResponse.json({ ok: true, equity, pnlPct });
  }

  
  // 7. ADMIN: Delete VIP Battle permanently
  if (action === "DELETE") {
    const battleId = String(body?.battleId || "").trim();
    if (!battleId) return NextResponse.json({ ok: false, error: "battleId missing" }, { status: 400 });
    await sbFetch(`${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, cfg.headers, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    return NextResponse.json({ ok: true, deleted: true });
  }

  // 8. ADMIN: Close & Hide Battle (sets ENDED + ADMIN visibility)
  if (action === "CLOSE") {
    const battleId = String(body?.battleId || "").trim();
    if (!battleId) return NextResponse.json({ ok: false, error: "battleId missing" }, { status: 400 });
    const nowIso = new Date().toISOString();
    await sbFetch(`${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, cfg.headers, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ status: "ENDED", visibility: "ADMIN", settled_at: nowIso }),
    });
    return NextResponse.json({ ok: true, closed: true });
  }

  // 9. ADMIN: Change Visibility (APP / ADMIN / BOTH)
  if (action === "SET_VISIBILITY") {
    const battleId = String(body?.battleId || "").trim();
    const vis = ["APP", "ADMIN", "BOTH"].includes(String(body?.visibility || "").toUpperCase())
      ? String(body.visibility).toUpperCase()
      : "BOTH";
    if (!battleId) return NextResponse.json({ ok: false, error: "battleId missing" }, { status: 400 });
    await sbFetch(`${cfg.url}/rest/v1/vip_battles?id=eq.${encodeURIComponent(battleId)}`, cfg.headers, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ visibility: vis }),
    });
    return NextResponse.json({ ok: true, visibility: vis });
  }

  return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
}
