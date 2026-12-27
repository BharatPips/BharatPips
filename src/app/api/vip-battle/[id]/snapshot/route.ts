import { NextRequest, NextResponse } from "next/server";
import { authenticate, listSnapshots, saveSnapshots, listParticipants, logAudit, getBattle, getServiceClient, adjustBp, postChat } from "@/lib/vip-battle/db";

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

  try {
    const battle = await getBattle(id);
    if (!battle) return NextResponse.json({ ok: false, error: "Battle not found" }, { status: 404 });

    const existingSnaps = await listSnapshots(id);
    const isFresh = existingSnaps.length === 0;

    // Non-admin: allow only if battle ended/archived AND not yet settled
    if (!auth.isAdmin) {
      if (!["ENDED", "ARCHIVED"].includes(battle.status)) {
        return NextResponse.json({ ok: false, error: "Admin only" }, { status: 403 });
      }
      if (!isFresh) {
        return NextResponse.json({ ok: true, snapshots: existingSnaps }, { headers: { "Cache-Control": "no-store" } });
      }
    }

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

    // Prize payout (only once, based on audit log)
    if (isFresh && battle.entry_fee_bp > 0 && snapRows.length > 0) {
      const { data: existingPrize } = await sb.from("vip_battle_audit_log").select("id").eq("battle_id", id).eq("action", "PRIZE_PAID").limit(1);
      if (!existingPrize || existingPrize.length === 0) {
        const winner = snapRows.find((r) => r.rank === 1 && r.role === "TRADER");
        if (winner) {
          const pool = battle.entry_fee_bp * traders.length;
          if (pool > 0) {
            const adj = await adjustBp(winner.user_id, pool, `VIP Battle prize: ${battle.title}`);
            if (adj.ok) {
              await postChat({
                battle_id: id,
                user_id: "SYSTEM",
                nickname: "System",
                role: "ADMIN",
                message: `🏆 Winner ${winner.user_id} wins ${pool} BP prize!`,
                is_system: true,
              });
              await logAudit({ battle_id: id, admin_id: "SYSTEM", action: "PRIZE_PAID", details: { winner: winner.user_id, amount: pool, traders: traders.length } });
            }
          }
        }
      }
    }

    await logAudit({ battle_id: id, admin_id: auth.userId || "SYSTEM", action: "SETTLE" });
    return NextResponse.json({ ok: true, snapshots: snapRows });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
