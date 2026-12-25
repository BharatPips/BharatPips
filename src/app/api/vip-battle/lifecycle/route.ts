import { NextRequest, NextResponse } from "next/server";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import { getVipStore } from "@/lib/vip-battle/store";

export const dynamic = "force-dynamic";

const ARCHIVE_DELAY_MS = 3600 * 1000;

function runSweeps() {
  const store = getVipStore();
  const now = Date.now();
  for (const b of store.battles) {
    if (b.status === "LIVE" && b.ends_at) {
      const endMs = Date.parse(b.ends_at);
      if (Number.isFinite(endMs) && now >= endMs) {
        b.status = "ENDED";
        b.ended_at = b.ended_at ?? new Date(now).toISOString();
        b.settled_at = b.settled_at ?? new Date(now).toISOString();
        b.remaining_seconds = 0;
      }
    }
    if (b.status === "ENDED" && b.settled_at && !b.archived_at) {
      const settledMs = Date.parse(b.settled_at);
      if (Number.isFinite(settledMs) && now >= settledMs + ARCHIVE_DELAY_MS) {
        b.archived_at = new Date(now).toISOString();
      }
    }
  }
}

export async function GET(req: NextRequest) {
  runSweeps();
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  const isAdmin = isVipOwnerAdmin(userId, email);
  const store = getVipStore();

  const battles = store.battles
    .filter((b) => {
      if (isAdmin) return true;
      return b.visibility === "APP" || b.visibility === "BOTH";
    })
    .map((b) => {
      const { trader_pass_hash: _t, spectator_pass_hash: _s, ...safe } = b;
      return safe;
    });

  const requests = isAdmin ? store.requests : [];
  return NextResponse.json({ ok: true, battles, requests, isAdmin });
}

export async function POST(req: NextRequest) {
  runSweeps();
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  if (!isVipOwnerAdmin(userId, email)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const battleId = String(body?.battleId ?? "").trim();
  const action = String(body?.action ?? "").trim().toUpperCase();
  const store = getVipStore();
  const battle = store.battles.find((b) => b.id === battleId);

  if (!battle) {
    return NextResponse.json({ ok: false, error: "BATTLE_NOT_FOUND" }, { status: 404 });
  }

  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  if (action === "START") {
    const durSec = battle.paused_remaining_sec ?? battle.duration_seconds;
    battle.status = "LIVE";
    battle.rules_locked = true;
    battle.starts_at = battle.starts_at ?? nowIso;
    battle.ends_at = new Date(now + durSec * 1000).toISOString();
    battle.paused_remaining_sec = null;
    battle.remaining_seconds = durSec;
  } else if (action === "PAUSE") {
    if (battle.status === "LIVE") {
      const rem = battle.ends_at
        ? Math.max(0, Math.floor((Date.parse(battle.ends_at) - now) / 1000))
        : battle.remaining_seconds;
      battle.status = "PAUSED";
      battle.paused_remaining_sec = rem;
      battle.remaining_seconds = rem;
      battle.ends_at = null;
    }
  } else if (action === "RESUME") {
    if (battle.status === "PAUSED") {
      const rem = battle.paused_remaining_sec ?? battle.remaining_seconds;
      battle.status = "LIVE";
      battle.ends_at = new Date(now + rem * 1000).toISOString();
      battle.paused_remaining_sec = null;
    }
  } else if (action === "END") {
    battle.status = "ENDED";
    battle.ended_at = battle.ended_at ?? nowIso;
    battle.settled_at = battle.settled_at ?? nowIso;
    battle.ends_at = null;
    battle.remaining_seconds = 0;
  } else if (action === "ARCHIVE_NOW") {
    battle.status = "ENDED";
    battle.ended_at = battle.ended_at ?? nowIso;
    battle.settled_at = battle.settled_at ?? nowIso;
    battle.archived_at = nowIso;
  } else if (action === "DELETE") {
    store.battles = store.battles.filter((b) => b.id !== battleId);
    store.requests = store.requests.filter((r) => r.battle_id !== battleId);
    return NextResponse.json({ ok: true, deleted: battleId });
  } else {
    return NextResponse.json({ ok: false, error: "INVALID_ACTION" }, { status: 400 });
  }

  const { trader_pass_hash: _t, spectator_pass_hash: _s, ...safe } = battle;
  return NextResponse.json({ ok: true, battle: safe });
}