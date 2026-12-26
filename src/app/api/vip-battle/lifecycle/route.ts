import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import { getVipStore , persistVipStore} from "@/lib/vip-battle/store";
import { hydrateVipStoreFromSupabase } from "@/lib/vip-battle/store";

export const dynamic = "force-dynamic";

function hashPass(pass: string): string {
  return crypto.createHash("sha256").update(pass).digest("hex");
}

export async function GET(req: NextRequest) {
  await hydrateVipStoreFromSupabase();
  await hydrateVipStoreFromSupabase();
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  const isAdmin = isVipOwnerAdmin(userId, email);
  const store = getVipStore() as unknown as Record<string, unknown> & {
    battles: Array<Record<string, unknown>>;
    requests: Array<Record<string, unknown>>;
    participants?: Array<Record<string, unknown>>;
  };
  if (!Array.isArray(store.participants)) store.participants = [];

  const battles = store.battles
    .filter((b) => isAdmin || b.visibility !== "ADMIN")
    .map((b) => {
      const id = String(b.id ?? "");
      const bParts = store.participants!.filter((p) => String(p.battle_id) === id);
      const traderCount = bParts.filter((p) => p.role === "TRADER").length;
      const spectatorCount = bParts.filter((p) => p.role === "SPECTATOR").length;
      const pendingCount = store.requests.filter((r) => String(r.battle_id) === id && r.status === "PENDING").length;
      const { trader_pass_hash: _t, spectator_pass_hash: _s, ...safe } = b;
      return {
        ...safe,
        trader_count: traderCount,
        spectator_count: spectatorCount,
        pending_count: pendingCount,
        participants: isAdmin ? bParts : [],
      };
    });

  return NextResponse.json({
    ok: true,
    isAdmin,
    battles,
    requests: isAdmin ? store.requests : store.requests.filter((r) => r.user_id === userId),
  });
}

export async function POST(req: NextRequest) {
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  if (!isVipOwnerAdmin(userId, email)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const battleId = String(body?.battleId ?? "").trim();
  const action = String(body?.action ?? "").trim().toUpperCase();
  const store = getVipStore() as unknown as Record<string, unknown> & {
    battles: Array<Record<string, unknown>>;
    requests: Array<Record<string, unknown>>;
    participants?: Array<Record<string, unknown>>;
  };
  if (!Array.isArray(store.participants)) store.participants = [];

  const idx = store.battles.findIndex((b) => String(b.id) === battleId);
  if (idx < 0) {
    return NextResponse.json({ ok: false, error: "BATTLE_NOT_FOUND" }, { status: 404 });
  }

  const battle = store.battles[idx];
  if (action === "DELETE") {
    store.battles.splice(idx, 1);
    store.requests = store.requests.filter((r) => String(r.battle_id) !== battleId);
    store.participants = store.participants.filter((p) => String(p.battle_id) !== battleId);
    persistVipStore();
  return NextResponse.json({ ok: true, deleted: battleId });
  }

  if (action === "EDIT") {
    const patch = (body?.patch ?? {}) as Record<string, unknown>;
    if (typeof patch.title === "string" && patch.title.trim().length >= 3) battle.title = patch.title.trim();
    if (patch.visibility === "ADMIN" || patch.visibility === "APP" || patch.visibility === "BOTH") battle.visibility = patch.visibility;
    if (patch.tier === "BEGINNER" || patch.tier === "PRO" || patch.tier === "ELITE") battle.tier = patch.tier;
    if (Number.isFinite(Number(patch.starting_capital_inr)) && Number(patch.starting_capital_inr) >= 1000) battle.starting_capital_inr = Number(patch.starting_capital_inr);
    if (Number.isFinite(Number(patch.leverage)) && Number(patch.leverage) >= 1 && Number(patch.leverage) <= 2000) battle.leverage = Number(patch.leverage);
    if (Number.isFinite(Number(patch.trader_seat_cap)) && Number(patch.trader_seat_cap) >= 1) battle.trader_seat_cap = Number(patch.trader_seat_cap);
    if (Number.isFinite(Number(patch.spectator_seat_cap)) && Number(patch.spectator_seat_cap) >= 1) battle.spectator_seat_cap = Number(patch.spectator_seat_cap);
    if (typeof patch.require_approval === "boolean") battle.require_approval = patch.require_approval;
    if (patch.rules_json && typeof patch.rules_json === "object") battle.rules_json = patch.rules_json;
    battle.updated_at = new Date().toISOString();
  } else if (action === "ROTATE_PASS") {
    const traderPass = String(body?.trader_pass ?? "").trim();
    const spectatorPass = String(body?.spectator_pass ?? "").trim();
    if (traderPass.length < 4 || spectatorPass.length < 4 || traderPass === spectatorPass) {
      return NextResponse.json({ ok: false, error: "INVALID_PASSCODES" }, { status: 400 });
    }
    battle.trader_pass_hash = hashPass(traderPass);
    battle.spectator_pass_hash = hashPass(spectatorPass);
    battle.pass_version = Number(battle.pass_version ?? 1) + 1;
    battle.updated_at = new Date().toISOString();
  } else if (action === "START") {
    battle.status = "LIVE";
  } else if (action === "PAUSE") {
    battle.status = "PAUSED";
  } else if (action === "RESUME") {
    battle.status = "LIVE";
  } else if (action === "END") {
    battle.status = "ENDED";
    battle.ended_at = new Date().toISOString();
  } else if (action === "ARCHIVE_NOW") {
    battle.status = "ENDED";
    battle.archived_at = new Date().toISOString();
  }

  const { trader_pass_hash: _t, spectator_pass_hash: _s, ...safe } = battle;
  persistVipStore();
  return NextResponse.json({ ok: true, battle: safe });
}
