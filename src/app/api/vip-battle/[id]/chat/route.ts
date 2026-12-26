import { NextRequest, NextResponse } from "next/server";
import { authenticate, listChat, postChat, getParticipant } from "@/lib/vip-battle/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  try {
    const messages = await listChat(id, 200);
    return NextResponse.json({ ok: true, messages }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  try {
    const body = await req.json();
    const message = String(body?.message || "").trim();
    const nickname = String(body?.nickname || auth.userId || "").trim();
    if (!message || message.length > 500) {
      return NextResponse.json({ ok: false, error: "Message 1-500 chars" }, { status: 400 });
    }
    let role: "ADMIN" | "TRADER" | "SPECTATOR" = "SPECTATOR";
    if (auth.isAdmin) role = "ADMIN";
    else {
      const p = await getParticipant(id, auth.userId!);
      if (p) role = p.role;
    }
    const msg = await postChat({
      battle_id: id, user_id: auth.userId!, nickname, role, message,
    });
    return NextResponse.json({ ok: true, message: msg });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
