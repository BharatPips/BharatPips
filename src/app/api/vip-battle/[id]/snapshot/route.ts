import { NextRequest, NextResponse } from "next/server";
import { authenticate, listSnapshots, saveSnapshots, listParticipants, logAudit, getBattle, getServiceClient } from "@/lib/vip-battle/db";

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
    const battle = await getBattle(id);
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });
    const participants = await listParticipants(id);
    const traders = participants.filter((p) => p.role === "TRADER" && p.status !== "REFUNDED");

    const sb = getServiceClient();
    const { data: rows } = await sb.from("platform_settings").select("key,value").like("key", "terminal_state:vip%");
    const stateMap: Record<string, any> = {};
    for (const r of rows || []) {
      const rawKey = String(r.key || "").replace(/^terminal_state:/, "");
      let decoded = rawKey;
      try { decoded = decodeURIComponent(rawKey); } catch {}
      if (!decoded.startsWith(`vip:${id}:`)) continue;
      const uid = decoded.slice(`vip:${id}:`.length);
      if (uid) stateMap[uid] = r.value || {};
    }

    const defaultCap = Number(battle.starting_capital_inr) || 100000;
    const ranks = traders.map((t) => {
      const st = stateMap[t.user_id] || {};
      const balance = Number.isFinite(Number(st.balance)) ? Number(st.balance) : defaultCap;
      const equity = Number.isFinite(Number(st.equity)) ? Number(st.equity) : balance;
      const openTrades = Array.isArray(st.openTrades) ? st.openTrades : [];
      const closedTrades = Array.isArray(st.closedTrades) ? st.closedTrades : [];
      return {
        user_id: t.user_id,
        nickname: t.nickname,
        status: t.status,
        equity,
        trades_count: openTrades.length + closedTrades.length,
      };
    });

    ranks.sort((a, b) => {
      const ab = a.status === "BREACHED" ? 1 : 0;
      const bb = b.status === "BREACHED" ? 1 : 0;
      if (ab !== bb) return ab - bb;
      return b.equity - a.equity;
    });

    const snapRows = ranks.map((r, i) => ({
      user_id: r.user_id,
      nickname: r.nickname,
      role: "TRADER" as const,
      rank: i + 1,
      pnl: Number((r.equity - defaultCap).toFixed(2)),
      final_balance: Number(r.equity.toFixed(2)),
      trades_count: r.trades_count,
    }));

    await saveSnapshots(id, snapRows);
    await logAudit({ battle_id: id, admin_id: auth.userId!, action: "SETTLE" });
    return NextResponse.json({ ok: true, snapshots: snapRows });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

