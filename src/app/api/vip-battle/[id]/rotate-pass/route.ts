import { NextRequest, NextResponse } from "next/server";
import { authenticate, rotatePasscodes, logAudit } from "@/lib/vip-battle/db";
import { hashPasscode } from "@/lib/vip-battle/security";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  if (!auth.isAdmin) return NextResponse.json({ ok: false, error: "Admin only" }, { status: 403 });
  try {
    const body = await req.json();
    const traderPass = String(body?.trader_pass || "").trim();
    const spectatorPass = String(body?.spectator_pass || "").trim();
    if (!traderPass || !spectatorPass) return NextResponse.json({ ok: false, error: "Dono pass zaroori" }, { status: 400 });
    if (traderPass === spectatorPass) return NextResponse.json({ ok: false, error: "Pass alag hone chahiye" }, { status: 400 });
    const th = await hashPasscode(traderPass);
    const sh = await hashPasscode(spectatorPass);
    const battle = await rotatePasscodes(id, th, sh);
    await logAudit({ battle_id: id, admin_id: auth.userId!, action: "ROTATE_PASS", target: id });
    return NextResponse.json({ ok: true, battle });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
