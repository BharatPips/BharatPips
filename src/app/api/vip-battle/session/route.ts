import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { BATTLE_COOKIE_NAMES, decodeSessionClaim } from "@/lib/vip-battle/sessionAuth";
import { computeFillPrice, type BattleAsset } from "@/lib/vip-battle/priceEngine";

export async function POST(req: NextRequest) {
  const traderClaim = decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.TRADER)?.value);
  const role = traderClaim?.role ?? req.headers.get("x-bp-role") ?? "SPECTATOR";
  const headerStatus = req.headers.get("x-bp-trader-status") ?? "ACTIVE";

  if (role !== "TRADER") {
    return NextResponse.json({ error: "SPECTATOR_READ_ONLY" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const battleId = String(body?.battleId ?? traderClaim?.battleId ?? "").trim();
  const symbol = String(body?.symbol ?? "XAUUSD").toUpperCase() as BattleAsset;
  const side = String(body?.side ?? "BUY").toUpperCase() as "BUY" | "SELL";
  const orderType = String(body?.orderType ?? "MARKET").toUpperCase() as "MARKET" | "LIMIT" | "STOP";
  const lot = Number(body?.lot ?? 1);
  const markUsd = Number(body?.markUsd ?? 0);

  if (!["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"].includes(symbol)) {
    return NextResponse.json({ error: "ASSET_NOT_LOCKED" }, { status: 400 });
  }
  if (!["BUY", "SELL"].includes(side) || !(lot > 0)) {
    return NextResponse.json({ error: "INVALID_ORDER" }, { status: 400 });
  }

  const supabase = getVipBattleSupabase();
  if (supabase && battleId && traderClaim?.userId) {
    const [{ data: battle }, { data: part }] = await Promise.all([
      supabase.from("vip_battles").select("status, pass_version").eq("id", battleId).maybeSingle(),
      supabase
        .from("vip_battle_participants")
        .select("status, trading_enabled, pass_version")
        .eq("battle_id", battleId)
        .eq("user_id", traderClaim.userId)
        .eq("role", "TRADER")
        .maybeSingle(),
    ]);

    if (battle?.status !== "LIVE") {
      return NextResponse.json({ error: "BATTLE_NOT_LIVE" }, { status: 409 });
    }
    if (battle && Number(battle.pass_version) !== Number(traderClaim.passVersion)) {
      return NextResponse.json({ error: "PASS_ROTATED_REJOIN_REQUIRED" }, { status: 403 });
    }
    if (!part || part.status !== "ACTIVE" || !part.trading_enabled) {
      return NextResponse.json({ error: "TRADER_BREACHED_LOCKED" }, { status: 403 });
    }
  } else if (headerStatus !== "ACTIVE") {
    return NextResponse.json({ error: "TRADER_BREACHED_LOCKED" }, { status: 403 });
  }

  const fill = markUsd > 0 ? computeFillPrice(symbol, side, orderType, markUsd, body?.triggerUsd) : { accepted: true, fillUsd: undefined };
  return NextResponse.json({ ok: true, battleId, symbol, side, orderType, lot, fill });
}