import { NextRequest, NextResponse } from "next/server";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import { verifyPasscode } from "@/lib/vip-battle/security";
import { getVipStore } from "@/lib/vip-battle/store";
import { hydrateVipStoreFromSupabase } from "@/lib/vip-battle/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await hydrateVipStoreFromSupabase();
  await hydrateVipStoreFromSupabase();
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  if (!isVipOwnerAdmin(userId, email)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }
  return NextResponse.json({ ok: true, requests: getVipStore().requests });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const mode = String(body?.mode ?? "REQUEST").trim().toUpperCase();
  const store = getVipStore();

  if (mode === "REVIEW") {
    const userId = req.headers.get("x-bp-user-id");
    const email = req.headers.get("x-bp-email");
    if (!isVipOwnerAdmin(userId, email)) {
      return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
    }
    const requestId = String(body?.requestId ?? "").trim();
    const decision = String(body?.decision ?? "").trim().toUpperCase();
    const item = store.requests.find((r) => r.id === requestId);
    if (!item) {
      return NextResponse.json({ ok: false, error: "REQUEST_NOT_FOUND" }, { status: 404 });
    }
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return NextResponse.json({ ok: false, error: "INVALID_DECISION" }, { status: 400 });
    }
    item.status = decision;
    return NextResponse.json({ ok: true, request: item });
  }

  const battleId = String(body?.battleId ?? "").trim();
  const role: "TRADER" | "SPECTATOR" = String(body?.role ?? "TRADER").trim().toUpperCase() === "SPECTATOR" ? "SPECTATOR" : "TRADER";
  const passcode = String(body?.passcode ?? "").trim();
  const userId = String(body?.userId || req.headers.get("x-bp-user-id") || "").trim();
  const nickname = String(body?.nickname || userId || "Trader").trim();

  if (!battleId || !userId || !passcode) {
    return NextResponse.json({ ok: false, error: "MISSING_FIELDS" }, { status: 400 });
  }

  const battle = store.battles.find((b) => b.id === battleId);
  if (!battle) {
    return NextResponse.json({ ok: false, error: "BATTLE_NOT_FOUND" }, { status: 404 });
  }

  const hash = role === "TRADER" ? battle.trader_pass_hash : battle.spectator_pass_hash;
  if (!verifyPasscode(passcode, hash)) {
    return NextResponse.json({ ok: false, error: "INVALID_PASSCODE" }, { status: 403 });
  }

  const existing = store.requests.find(
    (r) => r.battle_id === battleId && r.user_id === userId && r.role === role
  );
  if (existing) {
    existing.status = battle.require_approval ? "PENDING" : "APPROVED";
    existing.nickname = nickname;
    return NextResponse.json({ ok: true, request: existing });
  }

  const created = {
    id: crypto.randomUUID(),
    battle_id: battleId,
    user_id: userId,
    nickname,
    role,
    status: battle.require_approval ? ("PENDING" as const) : ("APPROVED" as const),
    created_at: new Date().toISOString(),
  };
  store.requests.unshift(created);
  return NextResponse.json({ ok: true, request: created });
}
