import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { verifyAdminRequest } from "@/lib/vip-battle/ownerAuth";

const ALLOWED_ACTIONS = new Set([
  "CREATE_BATTLE",
  "UPDATE_RULES",
  "ROTATE_PASS",
  "START_LIVE",
  "PAUSE",
  "RESUME",
  "END_SETTLE",
  "DELETE",
]);

export async function POST(req: NextRequest) {
  const auth = verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "OWNER_ADMIN_ONLY" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "").toUpperCase();
  const battleId = String(body?.battleId ?? "").trim();

  if (!ALLOWED_ACTIONS.has(action)) {
    return NextResponse.json({ error: "INVALID_ADMIN_ACTION" }, { status: 400 });
  }

  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "SUPABASE_NOT_CONFIGURED" }, { status: 503 });
  }
  if (!battleId) {
    return NextResponse.json({ error: "BATTLE_ID_REQUIRED" }, { status: 400 });
  }

  if (action === "UPDATE_RULES") {
    const p = body?.payload ?? {};
    await supabase
      .from("vip_battles")
      .update({
        max_leverage: Number(p.maxLeverage ?? 20),
        max_drawdown_pct: Number(p.maxDrawdownPct ?? 10),
        seat_cap: Number(p.seatCap ?? 25),
        is_public: Boolean(p.isPublic ?? true),
      })
      .eq("id", battleId);
  }

  if (action === "ROTATE_PASS") {
    const { data: cur } = await supabase
      .from("vip_battles")
      .select("pass_version")
      .eq("id", battleId)
      .maybeSingle();
    const nextVer = Number(cur?.pass_version ?? 1) + 1;
    const updates: Record<string, unknown> = { pass_version: nextVer };
    if (body?.payload?.traderPass) updates.trader_pass_hash = String(body.payload.traderPass).trim();
    if (body?.payload?.spectatorPass) updates.spectator_pass_hash = String(body.payload.spectatorPass).trim();
    await supabase.from("vip_battles").update(updates).eq("id", battleId);
  }

  if (action === "START_LIVE") {
    await supabase.from("vip_battles").update({ status: "LIVE", rules_locked: true }).eq("id", battleId);
  }
  if (action === "PAUSE") {
    await supabase.from("vip_battles").update({ status: "PAUSED" }).eq("id", battleId);
  }
  if (action === "RESUME") {
    await supabase.from("vip_battles").update({ status: "LIVE" }).eq("id", battleId);
  }
  if (action === "END_SETTLE") {
    await supabase.from("vip_battles").update({ status: "ENDED" }).eq("id", battleId);
  }

  if (action === "DELETE") {
    const [{ data: battle }, { data: parts }] = await Promise.all([
      supabase.from("vip_battles").select("id, title, starting_capital_inr").eq("id", battleId).maybeSingle(),
      supabase
        .from("vip_battle_participants")
        .select("user_id, nickname, equity_inr, status")
        .eq("battle_id", battleId)
        .eq("role", "TRADER"),
    ]);

    if (battle && parts?.length) {
      const cap = Number(battle.starting_capital_inr ?? 100000);
      const sorted = [...parts].sort((a, b) => Number(b.equity_inr) - Number(a.equity_inr));
      await supabase.from("vip_battle_history_archive").insert(
        sorted.map((p, idx) => ({
          battle_id: battle.id,
          title: battle.title,
          user_id: p.user_id,
          nickname: p.nickname,
          final_rank: idx + 1,
          final_equity_inr: Number(p.equity_inr),
          return_pct: cap > 0 ? Number((((Number(p.equity_inr) - cap) / cap) * 100).toFixed(2)) : 0,
          status: p.status,
        }))
      );
    }

    await supabase.from("vip_battle_messages").delete().eq("battle_id", battleId);
    await supabase.from("vip_battles").delete().eq("id", battleId);
    return NextResponse.json({ ok: true, action, battleId, archivedAndWiped: true });
  }

  await supabase.from("vip_battle_audit_logs").insert({
    battle_id: battleId,
    actor_user_id: auth.actorId,
    action,
    meta: body?.payload ?? {},
  });

  return NextResponse.json({ ok: true, action, battleId, actorId: auth.actorId });
}