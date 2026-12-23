import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { BATTLE_COOKIE_NAMES, decodeSessionClaim } from "@/lib/vip-battle/sessionAuth";

export async function GET() {
  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "SUPABASE_NOT_CONFIGURED", battles: [] }, { status: 503 });
  }

  const { data, error } = await supabase
    .from("vip_battles")
    .select("id, title, status, seat_cap, symbols, starting_capital_inr, ends_at, created_at")
    .order("created_at", { ascending: false })
    .limit(25);

  if (error) {
    return NextResponse.json({ error: "BATTLES_QUERY_FAILED", battles: [] }, { status: 500 });
  }

  return NextResponse.json({ battles: data ?? [] });
}

export async function POST(req: NextRequest) {
  const adminClaim = decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.ADMIN)?.value);
  const role = adminClaim?.role ?? req.headers.get("x-bp-role") ?? "";
  if (role !== "ADMIN") {
    return NextResponse.json({ error: "ADMIN_ONLY" }, { status: 403 });
  }

  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "SUPABASE_NOT_CONFIGURED" }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  const traderPass = String(body?.traderPass ?? "").trim();
  const spectatorPass = String(body?.spectatorPass ?? "").trim();
  const seatCap = Number(body?.seatCap ?? 25);
  const startingCapitalInr = Number(body?.startingCapitalInr ?? 100000);

  if (title.length < 3 || !traderPass || !spectatorPass) {
    return NextResponse.json({ error: "INVALID_BATTLE_PAYLOAD" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("vip_battles")
    .insert({
      title,
      status: "LOBBY",
      seat_cap: seatCap,
      starting_capital_inr: startingCapitalInr,
      trader_pass_hash: traderPass,
      spectator_pass_hash: spectatorPass,
    })
    .select("id, title, status, seat_cap, symbols, starting_capital_inr")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message || "BATTLE_CREATE_FAILED" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, battle: data });
}