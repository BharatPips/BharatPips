import { NextRequest, NextResponse } from "next/server";
import { authenticate, listJoinRequests, reviewJoinRequest, createParticipant, logAudit, getBattle, adjustBp } from "@/lib/vip-battle/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  if (!auth.isAdmin) return NextResponse.json({ ok: false, error: "Admin only" }, { status: 403 });
  try {
    const requests = await listJoinRequests(id);
    return NextResponse.json({ ok: true, requests }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  if (!auth.isAdmin) return NextResponse.json({ ok: false, error: "Admin only" }, { status: 403 });
  try {
    const body = await req.json();
    const requestId = String(body?.requestId || "").trim();
    const decision = String(body?.decision || "").toUpperCase();
    if (!requestId || !["APPROVED", "REJECTED"].includes(decision)) {
      return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 });
    }

    const reqRow = await reviewJoinRequest(requestId, decision as "APPROVED" | "REJECTED", auth.userId!);

    if (decision === "APPROVED") {
      const battle = await getBattle(id);
      const fee = Number(battle?.entry_fee_bp) || 0;

      if (fee > 0) {
        const adj = await adjustBp(reqRow.user_id, -fee, `VIP Battle entry: ${battle?.title}`);
        if (!adj.ok) {
          await reviewJoinRequest(requestId, "REJECTED", auth.userId!);
          return NextResponse.json({ ok: false, error: adj.error || "User has insufficient BP for entry fee" }, { status: 402 });
        }
      }

      await createParticipant({
        battle_id: id,
        user_id: reqRow.user_id,
        nickname: reqRow.nickname,
        role: reqRow.role,
        entry_fee_paid: fee,
      });
    }

    await logAudit({ battle_id: id, admin_id: auth.userId!, action: `REVIEW_${decision}`, target: requestId });
    return NextResponse.json({ ok: true, request: reqRow }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
