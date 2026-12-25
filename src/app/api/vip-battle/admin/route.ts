import { NextRequest, NextResponse } from "next/server";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import { createDefaultVipRules, type VipRulesMap } from "@/lib/vip-battle/rules";

export const dynamic = "force-dynamic";

type StoredBattle = {
  id: string;
  title: string;
  rules: VipRulesMap;
  created_at: string;
  created_by: string;
};

const globalForVip = globalThis as typeof globalThis & {
  __vipBattlesStore?: StoredBattle[];
};

if (!globalForVip.__vipBattlesStore) {
  globalForVip.__vipBattlesStore = [];
}

function isAuthorized(req: NextRequest): boolean {
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  return isVipOwnerAdmin(userId, email);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }
  return NextResponse.json({ ok: true, battles: globalForVip.__vipBattlesStore });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const title = String(body?.title ?? "").trim();
  if (!title) {
    return NextResponse.json({ ok: false, error: "TITLE_REQUIRED" }, { status: 400 });
  }

  const mergedRules: VipRulesMap = {
    ...createDefaultVipRules(),
    ...(body?.rules && typeof body.rules === "object" ? body.rules : {}),
  };

  const actor = String(req.headers.get("x-bp-user-id") || req.headers.get("x-bp-email") || "BP001").trim();
  const battle: StoredBattle = {
    id: "vip-" + Date.now().toString(36),
    title,
    rules: mergedRules,
    created_at: new Date().toISOString(),
    created_by: actor,
  };

  globalForVip.__vipBattlesStore = [battle, ...(globalForVip.__vipBattlesStore ?? [])];
  return NextResponse.json({ ok: true, battle });
}