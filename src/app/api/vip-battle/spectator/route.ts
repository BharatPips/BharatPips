import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { sortRankBoard } from "@/lib/vip-battle/rankBoard";

export async function GET(req: NextRequest) {
  const battleId = (req.nextUrl.searchParams.get("battleId") ?? "").trim();
  const lastSyncMs = Number(req.nextUrl.searchParams.get("lastSyncMs") ?? "0");
  if (!battleId) return NextResponse.json({ error: "BATTLE_ID_REQUIRED" }, { status: 400 });

  const stale = !lastSyncMs || Date.now() - lastSyncMs > 5000;
  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({
      battleId,
      readOnly: true,
      throttleMs: 1500,
      seq: 1,
      stale,
      board: [],
    });
  }

  const [{ data: battle }, { data: parts }, { count: watchersCount }] = await Promise.all([
    supabase.from("vip_battles").select("title, status, starting_capital_inr").eq("id", battleId).maybeSingle(),
    supabase
      .from("vip_battle_participants")
      .select("user_id, nickname, equity_inr, status, breached_at, sl_strikes, joined_at")
      .eq("battle_id", battleId)
      .eq("role", "TRADER"),
    supabase
      .from("vip_battle_participants")
      .select("id", { count: "exact", head: true })
      .eq("battle_id", battleId)
      .eq("role", "SPECTATOR"),
  ]);

  const cap = Number(battle?.starting_capital_inr ?? 100000);
  const board = sortRankBoard(
    (parts ?? []).map((p) => ({
      userId: p.user_id,
      handle: p.nickname,
      equityInr: Number(p.equity_inr),
      startingCapitalInr: cap,
      status: p.status,
      breachedAtMs: p.breached_at ? new Date(p.breached_at).getTime() : null,
      slStrikes: p.sl_strikes,
      qualifiedAtMs: p.joined_at ? new Date(p.joined_at).getTime() : 0,
    }))
  );

  return NextResponse.json({
    battleId,
    title: battle?.title ?? "VIP Battle",
    status: battle?.status ?? "LOBBY",
    readOnly: true,
    throttleMs: 1500,
    seq: Math.floor(Date.now() / 1500),
    stale,
    watchersCount: watchersCount ?? 0,
    board,
  });
}