import { NextRequest, NextResponse } from "next/server";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import { createBattleRecord, getVipStore , persistVipStore} from "@/lib/vip-battle/store";
import { hydrateVipStoreFromSupabase } from "@/lib/vip-battle/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await hydrateVipStoreFromSupabase();
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  if (!isVipOwnerAdmin(userId, email)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }
  const battles = getVipStore().battles.map((b) => {
    const { trader_pass_hash: _t, spectator_pass_hash: _s, ...safe } = b;
    return safe;
  });
return NextResponse.json({ ok: true, battles, requests: getVipStore().requests });
}

export async function POST(req: NextRequest) {
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  if (!isVipOwnerAdmin(userId, email)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
  }

  const title = String(body.title ?? "").trim();
  const traderPass = String(body.trader_pass ?? "").trim();
  const spectatorPass = String(body.spectator_pass ?? "").trim();

  if (title.length < 3) {
    return NextResponse.json({ ok: false, error: "Title kam se kam 3 letters ka hona chahiye." }, { status: 400 });
  }
  if (!traderPass || !spectatorPass || traderPass === spectatorPass) {
    return NextResponse.json({ ok: false, error: "Trader aur Spectator passcode alag-alag zaroori hain." }, { status: 400 });
  }

  const created = createBattleRecord({
    title,
    tier: body.tier === "BEGINNER" || body.tier === "ELITE" ? body.tier : "PRO",
    mode: body.mode === "SIMPLE" ? "SIMPLE" : "PRO_DD",
    visibility: body.visibility === "ADMIN" || body.visibility === "APP" ? body.visibility : "BOTH",
    starting_capital_inr: Number(body.starting_capital_inr ?? 100000),
    leverage: Number(body.leverage ?? 100),
    duration_seconds: Number(body.duration_seconds ?? 7200),
    trader_seat_cap: Number(body.trader_seat_cap ?? 25),
    spectator_seat_cap: Number(body.spectator_seat_cap ?? 200),
    require_approval: Boolean(body.require_approval ?? true),
    allowed_symbols: Array.isArray(body.allowed_symbols) ? body.allowed_symbols : undefined,
    rules_json: body.rules_json && typeof body.rules_json === "object" ? body.rules_json : undefined,
    trader_pass: traderPass,
    spectator_pass: spectatorPass,
    created_by: String(userId || email || "BP001").trim(),
  });

  const { trader_pass_hash: _t, spectator_pass_hash: _s, ...safe } = created;
  persistVipStore();
  return NextResponse.json({ ok: true, battle: safe }, { status: 201 });
}
