import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { BATTLE_COOKIE_NAMES, decodeSessionClaim } from "@/lib/vip-battle/sessionAuth";

const ALLOWED_ACTIONS = new Set([
  "CREATE",
  "UPDATE_LOBBY",
  "ROTATE_PASS",
  "START_LIVE",
  "PAUSE",
  "RESUME",
  "END_SETTLE",
  "DELETE",
]);

export async function POST(req: NextRequest) {
  const adminClaim = decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.ADMIN)?.value);
  const role = adminClaim?.role ?? req.headers.get("x-bp-role") ?? "";
  const actorId = adminClaim?.userId ?? req.headers.get("x-bp-user-id")?.trim() ?? "ADMIN";

  if (role !== "ADMIN") {
    return NextResponse.json({ error: "ADMIN_ONLY" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "").toUpperCase();
  const battleId = String(body?.battleId ?? "").trim();

  if (!ALLOWED_ACTIONS.has(action)) {
    return NextResponse.json({ error: "INVALID_ADMIN_ACTION" }, { status: 400 });
  }

  const supabase = getVipBattleSupabase();
  if (!supabase || !battleId) {
    return NextResponse.json({ ok: true, action, battleId, actorId, mode: "STUB" });
  }

  if (action === "ROTATE_PASS") {
    const { data: cur } = await supabase
      .from("vip_battles")
      .select("pass_version")
      .eq("id", battleId)
      .maybeSingle();
    const nextVer = Number(cur?.pass_version ?? 1) + 1;
    await supabase
      .from("vip_battles")
      .update({ pass_version: nextVer })
      .eq("id", battleId);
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
    actor_user_id: actorId,
    action,
    meta: body?.payload ?? {},
  });

  return NextResponse.json({ ok: true, action, battleId, actorId });
}