import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { verifyAdminRequest } from "@/lib/vip-battle/ownerAuth";

export async function GET() {
  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "SUPABASE_NOT_CONFIGURED", battles: [] }, { status: 503 });
  }

  const { data, error } = await supabase
    .from("vip_battles")
    .select("id, title, status, seat_cap, symbols, starting_capital_inr, pass_version, ends_at, created_at")
    .order("created_at", { ascending: false })
    .limit(25);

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
  const traderPass = String(body?.traderPass ?? "").trim();
  const spectatorPass = String(body?.spectatorPass ?? "").trim();
  const seatCap = Math.min(200, Math.max(2, Number(body?.seatCap ?? 25)));
  const startingCapitalInr = Math.max(10000, Number(body?.startingCapitalInr ?? 100000));
  const maxLeverage = Math.min(200, Math.max(1, Number(body?.maxLeverage ?? 20)));
  const maxDrawdownPct = Math.min(90, Math.max(1, Number(body?.maxDrawdownPct ?? 10)));
  const isPublic = Boolean(body?.isPublic ?? true);
  const rawSymbols = Array.isArray(body?.symbols) ? body.symbols : ["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"];
  const symbols = rawSymbols
    .map((s: unknown) => String(s).toUpperCase().trim())
    .filter((s: string) => ["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"].includes(s));

  if (title.length < 3 || traderPass.length < 4 || spectatorPass.length < 4) {
    return NextResponse.json({ error: "TITLE_AND_PASSCODES_REQUIRED" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("vip_battles")
    .insert({
      title,
      status: "LOBBY",
      seat_cap: seatCap,
      starting_capital_inr: startingCapitalInr,
      max_leverage: maxLeverage,
      max_drawdown_pct: maxDrawdownPct,
      is_public: isPublic,
      symbols: symbols.length ? symbols : ["XAUUSD"],
      trader_pass_hash: traderPass,
      spectator_pass_hash: spectatorPass,
      pass_version: 1,
      created_by: auth.actorId,
    })
    .select("id, title, status, seat_cap, symbols, starting_capital_inr, pass_version")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message || "BATTLE_CREATE_FAILED" }, { status: 500 });
  }

  await supabase.from("vip_battle_audit_logs").insert({
    battle_id: data.id,
    actor_user_id: auth.actorId,
    action: "CREATE_BATTLE",
    meta: { title, seatCap, startingCapitalInr, maxLeverage, maxDrawdownPct, isPublic, symbols },
  });

  return NextResponse.json({ ok: true, battle: data });
}