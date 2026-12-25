import { NextRequest, NextResponse } from "next/server";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import { getVipStore } from "@/lib/vip-battle/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  const isAdmin = isVipOwnerAdmin(userId, email);
  const store = getVipStore();

  const battles = store.battles
    .filter((b) => isAdmin || b.visibility !== "ADMIN")
    .map((b) => {
      const { trader_pass_hash: _t, spectator_pass_hash: _s, ...safe } = b;
      return safe;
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
  const store = getVipStore();
  const idx = store.battles.findIndex((b) => b.id === battleId);
  if (idx < 0) {
    return NextResponse.json({ ok: false, error: "BATTLE_NOT_FOUND" }, { status: 404 });
  }

  const battle = store.battles[idx];
  if (action === "DELETE") {
    store.battles.splice(idx, 1);
    store.requests = store.requests.filter((r) => r.battle_id !== battleId);
    return NextResponse.json({ ok: true, deleted: battleId });
  }
  if (action === "START") battle.status = "LIVE";
  else if (action === "PAUSE") battle.status = "PAUSED";
  else if (action === "RESUME") battle.status = "LIVE";
  else if (action === "END") {
    battle.status = "ENDED";
    battle.ended_at = new Date().toISOString();
  } else if (action === "ARCHIVE_NOW") {
    battle.status = "ENDED";
    battle.archived_at = new Date().toISOString();
  }

  const { trader_pass_hash: _t, spectator_pass_hash: _s, ...safe } = battle;
  return NextResponse.json({ ok: true, battle: safe });
}
