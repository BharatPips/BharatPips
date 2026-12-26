import { NextRequest, NextResponse } from "next/server";
import { authenticate, getBattle, getParticipant, markBreach, postChat, logAudit } from "@/lib/vip-battle/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });

  try {
    const body = await req.json();
    const targetUserId = String(body?.userId || auth.userId || "").trim().toUpperCase();
    const reason = String(body?.reason || "Rule violation").trim();
    const mode = String(body?.mode || "BREACH").toUpperCase();

    if (mode !== "WARNING" && !auth.isAdmin && targetUserId !== (auth.userId || "").toUpperCase()) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const battle = await getBattle(id);
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });
    const participant = await getParticipant(id, targetUserId);
    if (!participant) return NextResponse.json({ ok: false, error: "Participant not found" }, { status: 404 });

    if (mode === "WARNING") {
      await postChat({
        battle_id: id,
        user_id: "SYSTEM",
        nickname: "System",
        role: "ADMIN",
        message: `⚠️ ${targetUserId}: ${reason}`,
        is_system: true,
        is_warning: true,
        is_breach: false,
      });
      return NextResponse.json({ ok: true, warning: true });
    }

    await markBreach(id, targetUserId, reason);
    await postChat({
      battle_id: id,
      user_id: "SYSTEM",
      nickname: "System",
      role: "ADMIN",
      message: `🚫 ${targetUserId} BREACHED: ${reason} — trading disabled`,
      is_system: true,
      is_warning: false,
      is_breach: true,
    });
    await logAudit({ battle_id: id, admin_id: auth.userId || "SYSTEM", action: "BREACH", target: targetUserId, details: { reason } });
    return NextResponse.json({ ok: true, breached: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
