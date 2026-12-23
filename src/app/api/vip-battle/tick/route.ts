import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const battleId = String(body?.battleId ?? "").trim();
  const breachUserId = String(body?.breachUserId ?? "").trim();
  const reason = String(body?.reason ?? "MAX_DRAWDOWN").trim();

  const supabase = getVipBattleSupabase();
  if (supabase && battleId && breachUserId) {
    const { data: updated } = await supabase
      .from("vip_battle_participants")
      .update({
        status: "BREACHED",
        trading_enabled: false,
        breached_at: new Date().toISOString(),
        breach_reason: reason,
      })
      .eq("battle_id", battleId)
      .eq("user_id", breachUserId)
      .eq("role", "TRADER")
      .eq("status", "ACTIVE")
      .select("user_id, role, status");

    return NextResponse.json({
      ok: true,
      idempotent: true,
      breached: Boolean(updated && updated.length > 0),
      rolePreserved: "TRADER",
    });
  }

  return NextResponse.json({
    ok: true,
    idempotent: true,
    gracePauseShift: true,
    settlementLockSec: 10,
  });
}