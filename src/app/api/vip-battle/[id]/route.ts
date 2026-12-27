import { NextRequest, NextResponse } from "next/server";
import { authenticate, getBattle, updateBattleLifecycle, logAudit } from "@/lib/vip-battle/db";
import type { VipLifecycleAction } from "@/lib/vip-battle/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });

  try {
    const battle = await getBattle(id);
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });
    return NextResponse.json({ ok: true, battle }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  // Non-admin: allow END only if time is up
  if (!auth.isAdmin) {
    const b = await getBattle(id);
    if (!b || b.status !== "LIVE" || !b.ends_at || new Date(b.ends_at).getTime() > Date.now()) {
      return NextResponse.json({ ok: false, error: "Admin only" }, { status: 403 });
    }
  }

  try {
    const body = await req.json();
    const action = String(body?.action || "").toUpperCase() as VipLifecycleAction;
    const allowed: VipLifecycleAction[] = ["START", "PAUSE", "RESUME", "END", "ARCHIVE", "CANCEL", "DELETE"];
    if (!allowed.includes(action)) {
      return NextResponse.json({ ok: false, error: "Invalid action" }, { status: 400 });
    }
    const battle = await updateBattleLifecycle(id, action, auth.userId!);
    await logAudit({ battle_id: id, admin_id: auth.userId!, action: `LIFECYCLE_${action}`, target: id });
    return NextResponse.json({ ok: true, battle }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

