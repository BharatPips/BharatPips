import { NextRequest, NextResponse } from "next/server";
import {
  authenticate, getBattle, getParticipant, countSeats,
  createParticipant, getJoinRequest, createJoinRequest, adjustBp, getServiceClient,
} from "@/lib/vip-battle/db";
import { verifyPasscode } from "@/lib/vip-battle/security";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });

  try {
    const body = await req.json();
    const passcode = String(body?.passcode || "").trim();
    const rawUid = String(body?.userId || auth.userId || "").trim().toUpperCase();
    const targetUserId = /^BP\d+$/i.test(rawUid) ? rawUid : (auth.userId || "");
    const nickname = String(body?.nickname || targetUserId || "").trim();
    if (!targetUserId) return NextResponse.json({ ok: false, error: "Valid BP*** User ID required" }, { status: 400 });
    if (!passcode) return NextResponse.json({ ok: false, error: "Passcode zaroori" }, { status: 400 });

    const battle = await getBattle(id);
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });
    if (["ENDED", "ARCHIVED", "CANCELLED"].includes(battle.status)) {
      return NextResponse.json({ ok: false, error: "Battle closed" }, { status: 400 });
    }

    let role: "TRADER" | "SPECTATOR" | null = null;
    if (verifyPasscode(passcode, battle.trader_pass_hash)) role = "TRADER";
    else if (verifyPasscode(passcode, battle.spectator_pass_hash)) role = "SPECTATOR";
    if (!role) return NextResponse.json({ ok: false, error: "Invalid passcode" }, { status: 400 });

    const existing = await getParticipant(id, targetUserId);
    if (existing) return NextResponse.json({ ok: false, error: "Already joined" }, { status: 409 });

    const cap = role === "TRADER" ? battle.trader_seat_cap : battle.spectator_seat_cap;
    const used = await countSeats(id, role);
    if (used >= cap) return NextResponse.json({ ok: false, error: "Seat full" }, { status: 409 });

    const fee = Number(battle.entry_fee_bp) || 0;
    const needApproval = battle.status !== "LOBBY" || battle.require_approval;

    if (needApproval) {
      const existingReq = await getJoinRequest(id, targetUserId, role);
      if (existingReq && existingReq.status === "PENDING") {
        return NextResponse.json({ ok: true, status: "PENDING", request: existingReq, role });
      }
      const request = await createJoinRequest({ battle_id: id, user_id: targetUserId, nickname, role });
      return NextResponse.json({ ok: true, status: "PENDING", request, role });
    }

    // Auto-join: insert participant first (atomic via unique), then deduct fee
    let participant;
    try {
      participant = await createParticipant({
        battle_id: id, user_id: targetUserId, nickname, role, entry_fee_paid: fee,
      });
    } catch (e) {
      return NextResponse.json({ ok: false, error: "Already joined" }, { status: 409 });
    }

    if (fee > 0) {
      const adj = await adjustBp(auth.userId!, -fee, `VIP Battle entry: ${battle.title}`);
      if (!adj.ok) {
        // Rollback participant
        try {
          const sb = getServiceClient();
          await sb.from("vip_battle_participants").delete().eq("battle_id", id).eq("user_id", targetUserId);
        } catch {}
        return NextResponse.json({ ok: false, error: adj.error || `Insufficient BP (need ${fee})` }, { status: 402 });
      }
    }

    return NextResponse.json({ ok: true, status: "JOINED", participant, role });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}


