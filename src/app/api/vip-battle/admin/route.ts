import { NextRequest, NextResponse } from "next/server";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";

export const dynamic = "force-dynamic";

function isAuthorized(req: NextRequest): boolean {
  const userId = req.headers.get("x-bp-user-id");
  const email = req.headers.get("x-bp-email");
  return isVipOwnerAdmin(userId, email);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }
  return NextResponse.json({ ok: true, admin: true });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }
  return NextResponse.json({ ok: true, admin: true });
}