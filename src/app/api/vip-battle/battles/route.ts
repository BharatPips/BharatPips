import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { verifyAdminRequest } from "@/lib/vip-battle/ownerAuth";

export async function GET() {
  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "SUPABASE_NOT_CONFIGURED", battles: [] }, { status: 503 });
  }

  const { data, error } = await supabase
    .from("vip_battles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message || "BATTLES_QUERY_FAILED", battles: [] }, { status: 500 });
  }

  return NextResponse.json({ battles: data ?? [] });
}

export async function POST(req: NextRequest) {
  const auth = verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "OWNER_ADMIN_ONLY" }, { status: 403 });
  }

  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "SUPABASE_NOT_CONFIGURED" }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  const description = String(body?.description ?? "").trim();
  const ruleTemplate = String(body?.ruleTemplate ?? "CUSTOM").trim();
  const traderPass = String(body?.traderPass ?? "").trim();
  const spectatorPass = String(body?.spectatorPass ?? "").trim();

  if (title.length < 3 || traderPass.length < 4 || spectatorPass.length < 4) {
    return NextResponse.json({ error: "TITLE_AND_PASSCODES_REQUIRED" }, { status: 400 });
  }

  const seatCap = Math.min(500, Math.max(2, Number(body?.seatCap ?? 25)));
  const spectatorCap = Math.min(5000, Math.max(10, Number(body?.spectatorCap ?? 200)));
  const startingCapitalInr = Math.max(10000, Number(body?.startingCapitalInr ?? 100000));
  const leverage = Math.min(500, Math.max(1, Number(body?.leverage ?? 20)));
  const maxDrawdownPct = Math.min(95, Math.max(1, Number(body?.maxDrawdownPct ?? 10)));
  const dailyLossLimitPct = Math.min(95, Math.max(1, Number(body?.dailyLossLimitPct ?? 5)));
  const minLot = Math.max(0.01, Number(body?.minLot ?? 0.01));
  const maxLot = Math.max(minLot, Number(body?.maxLot ?? 10));
  const maxOpenPositions = Math.min(100, Math.max(1, Number(body?.maxOpenPositions ?? 10)));
  const marginCallPct = Math.min(100, Math.max(10, Number(body?.marginCallPct ?? 80)));
  const stopOutPct = Math.min(marginCallPct, Math.max(5, Number(body?.stopOutPct ?? 50)));
  const durationMinutes = Math.min(10080, Math.max(5, Number(body?.durationMinutes ?? 120)));
  const entryFeeInr = Math.max(0, Number(body?.entryFeeInr ?? 0));
  const prizePoolInr = Math.max(0, Number(body?.prizePoolInr ?? 0));
  const visibility = body?.visibility === "PRIVATE" ? "PRIVATE" : "PUBLIC";
  const isPublic = visibility === "PUBLIC";

  const allowedSyms = ["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD", "EURUSD", "GBPUSD", "USDJPY", "US30", "NAS100"];
  const rawSymbols = Array.isArray(body?.symbols) ? body.symbols : ["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"];
  const symbols = rawSymbols
    .map((s: unknown) => String(s).toUpperCase().trim())
    .filter((s: string) => allowedSyms.includes(s));

  const battleCode = `VIP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const fullPayload: Record<string, unknown> = {
    battle_code: battleCode,
    title,
    description,
    rule_template: ruleTemplate,
    visibility,
    is_public: isPublic,
    status: "LOBBY",
    seat_cap: seatCap,
    spectator_cap: spectatorCap,
    starting_capital_inr: startingCapitalInr,
    leverage,
    max_leverage: leverage,
    max_drawdown_pct: maxDrawdownPct,
    daily_loss_limit_pct: dailyLossLimitPct,
    min_lot: minLot,
    max_lot: maxLot,
    max_open_positions: maxOpenPositions,
    margin_call_pct: marginCallPct,
    stop_out_pct: stopOutPct,
    duration_minutes: durationMinutes,
    entry_fee_inr: entryFeeInr,
    prize_pool_inr: prizePoolInr,
    allow_hedging: Boolean(body?.allowHedging ?? true),
    allow_chat_traders: Boolean(body?.allowChatTraders ?? true),
    allow_chat_spectators: Boolean(body?.allowChatSpectators ?? true),
    hide_live_trades: Boolean(body?.hideLiveTrades ?? true),
    rules_locked: false,
    symbols: symbols.length ? symbols : ["XAUUSD"],
    trader_pass: traderPass,
    spectator_pass: spectatorPass,
    trader_pass_hash: traderPass,
    spectator_pass_hash: spectatorPass,
    pass_version: 1,
    created_by: auth.actorId,
  };

  let { data, error } = await supabase.from("vip_battles").insert(fullPayload).select("*").single();

  // Fallback if an older DB lacks optional columns
  if (error) {
    const minimalPayload: Record<string, unknown> = {
      title,
      status: "LOBBY",
      seat_cap: seatCap,
      starting_capital_inr: startingCapitalInr,
      max_leverage: leverage,
      max_drawdown_pct: maxDrawdownPct,
      is_public: isPublic,
      symbols: symbols.length ? symbols : ["XAUUSD"],
      trader_pass: traderPass,
      spectator_pass: spectatorPass,
      trader_pass_hash: traderPass,
      spectator_pass_hash: spectatorPass,
      pass_version: 1,
      created_by: auth.actorId,
    };
    const retry = await supabase.from("vip_battles").insert(minimalPayload).select("*").single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return NextResponse.json({ error: error?.message || "BATTLE_CREATE_FAILED" }, { status: 500 });
  }

  await supabase.from("vip_battle_audit_logs").insert({
    battle_id: data.id,
    actor_user_id: auth.actorId,
    action: "CREATE_BATTLE",
    meta: { battleCode, title, ruleTemplate, visibility, seatCap, leverage, maxDrawdownPct, durationMinutes, symbols },
  });

  return NextResponse.json({ ok: true, battle: data });
}