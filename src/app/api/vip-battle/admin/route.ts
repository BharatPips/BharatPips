import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { verifyAdminRequest } from "@/lib/vip-battle/ownerAuth";

const ALLOWED_ACTIONS = new Set([
  "UPDATE_RULES",
  "ROTATE_PASS",
  "START_LIVE",
  "PAUSE",
  "RESUME",
  "END_SETTLE",
  "DELETE",
]);

function genCode(prefix: string) {
  return `${prefix}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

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

  const payload = (body?.payload ?? {}) as Record<string, unknown>;

  if (action === "UPDATE_RULES") {
    const lev = Math.min(500, Math.max(1, Number(payload.leverage ?? payload.maxLeverage ?? 20)));
    const vis = payload.visibility === "PRIVATE" ? "PRIVATE" : "PUBLIC";
    const updates: Record<string, unknown> = {
      title: payload.title ? String(payload.title).trim() : undefined,
      description: payload.description !== undefined ? String(payload.description).trim() : undefined,
      visibility: vis,
      is_public: vis === "PUBLIC",
      seat_cap: Math.min(500, Math.max(2, Number(payload.seatCap ?? 25))),
      spectator_cap: Math.min(5000, Math.max(10, Number(payload.spectatorCap ?? 200))),
      starting_capital_inr: Math.max(10000, Number(payload.startingCapitalInr ?? 100000)),
      leverage: lev,
      max_leverage: lev,
      max_drawdown_pct: Math.min(95, Math.max(1, Number(payload.maxDrawdownPct ?? 10))),
      daily_loss_limit_pct: Math.min(95, Math.max(1, Number(payload.dailyLossLimitPct ?? 5))),
      min_lot: Math.max(0.01, Number(payload.minLot ?? 0.01)),
      max_lot: Math.max(0.01, Number(payload.maxLot ?? 10)),
      max_open_positions: Math.min(100, Math.max(1, Number(payload.maxOpenPositions ?? 10))),
      margin_call_pct: Math.min(100, Math.max(10, Number(payload.marginCallPct ?? 80))),
      stop_out_pct: Math.min(100, Math.max(5, Number(payload.stopOutPct ?? 50))),
      duration_minutes: Math.min(10080, Math.max(5, Number(payload.durationMinutes ?? 120))),
      entry_fee_inr: Math.max(0, Number(payload.entryFeeInr ?? 0)),
      prize_pool_inr: Math.max(0, Number(payload.prizePoolInr ?? 0)),
      allow_hedging: Boolean(payload.allowHedging ?? true),
      allow_chat_traders: Boolean(payload.allowChatTraders ?? true),
      allow_chat_spectators: Boolean(payload.allowChatSpectators ?? true),
      hide_live_trades: Boolean(payload.hideLiveTrades ?? true),
    };
    Object.keys(updates).forEach((k) => updates[k] === undefined && delete updates[k]);
    const { error } = await supabase.from("vip_battles").update(updates).eq("id", battleId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (action === "ROTATE_PASS") {
    const { data: cur } = await supabase.from("vip_battles").select("pass_version").eq("id", battleId).maybeSingle();
    const nextVer = Number(cur?.pass_version ?? 1) + 1;
    const nextTrader = String(payload.traderPass ?? "").trim() || genCode("TRD");
    const nextSpectator = String(payload.spectatorPass ?? "").trim() || genCode("SPC");
    const { error } = await supabase
      .from("vip_battles")
      .update({
        pass_version: nextVer,
        trader_pass: nextTrader,
        spectator_pass: nextSpectator,
        trader_pass_hash: nextTrader,
        spectator_pass_hash: nextSpectator,
      })
      .eq("id", battleId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (action === "START_LIVE") {
    const { error } = await supabase.from("vip_battles").update({ status: "LIVE", rules_locked: true }).eq("id", battleId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (action === "PAUSE") {
    const { error } = await supabase.from("vip_battles").update({ status: "PAUSED" }).eq("id", battleId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (action === "RESUME") {
    const { error } = await supabase.from("vip_battles").update({ status: "LIVE" }).eq("id", battleId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (action === "END_SETTLE") {
    const { error } = await supabase.from("vip_battles").update({ status: "ENDED" }).eq("id", battleId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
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

    await Promise.all([
      supabase.from("vip_battle_orders").delete().eq("battle_id", battleId),
      supabase.from("vip_battle_ticks").delete().eq("battle_id", battleId),
      supabase.from("vip_battle_participants").delete().eq("battle_id", battleId),
      supabase.from("vip_battle_messages").delete().eq("battle_id", battleId),
    ]);

    const { error: delErr } = await supabase.from("vip_battles").delete().eq("id", battleId);
    if (delErr) {
      return NextResponse.json({ error: delErr.message || "BATTLE_DELETE_FAILED" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, action, battleId, deleted: true });
  }

  await supabase.from("vip_battle_audit_logs").insert({
    battle_id: battleId,
    actor_user_id: auth.actorId,
    action,
    meta: payload,
  });

  return NextResponse.json({ ok: true, action, battleId, actorId: auth.actorId });
}