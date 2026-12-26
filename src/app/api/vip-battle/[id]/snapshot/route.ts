import { NextRequest, NextResponse } from "next/server";
import { authenticate, listSnapshots, saveSnapshots, listParticipants, logAudit } from "@/lib/vip-battle/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  try {
    const snapshots = await listSnapshots(id);
    return NextResponse.json({ ok: true, snapshots }, { headers: { "Cache-Control": "no-store" } });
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
    const participants = await listParticipants(id);
    const traders = participants.filter((p) => p.role === "TRADER");
    const rows = traders.map((p, i) => ({
      user_id: p.user_id, nickname: p.nickname, role: p.role,
      rank: i + 1, pnl: 0, final_balance: 0, trades_count: 0,
    }));
    await saveSnapshots(id, rows);
    await logAudit({ battle_id: id, admin_id: auth.userId!, action: "SETTLE" });
    return NextResponse.json({ ok: true, snapshots: rows });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
