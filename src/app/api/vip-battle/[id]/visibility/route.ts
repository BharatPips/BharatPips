import { NextRequest, NextResponse } from "next/server";
import { authenticate, updatePostEndVisibility, logAudit } from "@/lib/vip-battle/db";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  if (!auth.isAdmin) return NextResponse.json({ ok: false, error: "Admin only" }, { status: 403 });
  try {
    const body = await req.json();
    const value = String(body?.post_end_visibility || "").toUpperCase();
    if (!["ADMIN", "BOTH"].includes(value)) {
      return NextResponse.json({ ok: false, error: "ADMIN ya BOTH" }, { status: 400 });
    }
    const battle = await updatePostEndVisibility(id, value as "ADMIN" | "BOTH");
    await logAudit({ battle_id: id, admin_id: auth.userId!, action: "POST_END_VISIBILITY", details: { value } });
    return NextResponse.json({ ok: true, battle });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
