import { NextRequest, NextResponse } from "next/server";
import { authenticate, getBattle, listParticipants, getServiceClient } from "@/lib/vip-battle/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });

  try {
    const battle = await getBattle(id);
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });

    const participants = await listParticipants(id);
    const traders = participants.filter((p) => p.role === "TRADER" && p.status !== "REFUNDED");

    const sb = getServiceClient();
    const { data: rows } = await sb
      .from("platform_settings")
      .select("key,value")
      .like("key", "terminal_state:vip%");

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
      const floatingPnlInr = Number.isFinite(Number(st.floatingPnlInr)) ? Number(st.floatingPnlInr) : 0;
      const realizedPnlInr = Number.isFinite(Number(st.realizedPnlInr)) ? Number(st.realizedPnlInr) : 0;
      const openTrades = Array.isArray(st.openTrades) ? st.openTrades : [];
      const closedTrades = Array.isArray(st.closedTrades) ? st.closedTrades : [];
      return {
        user_id: t.user_id,
        nickname: t.nickname,
        status: t.status, breachReason: t.breach_reason || null,
        balance,
        equity,
        floatingPnlInr,
        realizedPnlInr,
        pnlPct: defaultCap > 0 ? Number((((equity - defaultCap) / defaultCap) * 100).toFixed(2)) : 0,
        openCount: openTrades.length,
        closedCount: closedTrades.length,
        totalTrades: openTrades.length + closedTrades.length,
        openTrades,
        closedTrades,
      };
    });

    ranks.sort((a, b) => {
      const ab = a.status === "BREACHED" ? 1 : 0;
      const bb = b.status === "BREACHED" ? 1 : 0;
      if (ab !== bb) return ab - bb;
      return b.equity - a.equity;
    });
    const ranked = ranks.map((r, i) => ({ ...r, rank: i + 1 }));

    return NextResponse.json(
      { ok: true, ranks: ranked, battleStatus: battle.status, remainingSeconds: battle.remaining_seconds, endsAt: battle.ends_at },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

