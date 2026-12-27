import { Crown, Flag } from "lucide-react";
﻿"use client";

import { useEffect, useState } from "react";
import type { VipBattleRow, VipSnapshotRow } from "./types";
import { vipFetch } from "./types";

interface Props {
  battle: VipBattleRow;
}

export function BattleResultSummary({ battle }: Props) {
  const [snapshots, setSnapshots] = useState<VipSnapshotRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!["ENDED", "ARCHIVED"].includes(battle.status)) { setLoading(false); return; }
    vipFetch<{ snapshots: VipSnapshotRow[] }>(`/api/vip-battle/${battle.id}/snapshot`)
      .then((r) => setSnapshots(r.data?.snapshots || []))
      .finally(() => setLoading(false));
  }, [battle.id, battle.status]);

  if (!["ENDED", "ARCHIVED"].includes(battle.status)) return null;
  if (loading) return <div className="text-slate-400 text-xs p-3">Loading results...</div>;
  if (snapshots.length === 0) {
    return (
      <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs text-amber-200 font-bold">
        Battle ended — results pending settlement.
      </div>
    );
  }

  const traders = snapshots.filter((s) => s.role === "TRADER").sort((a, b) => a.rank - b.rank);
  const winner = traders[0];
  const second = traders[1];
  const third = traders[2];
  const totalTrades = traders.reduce((a, s) => a + Number(s.trades_count || 0), 0);
  const totalPnl = traders.reduce((a, s) => a + Number(s.pnl || 0), 0);
  const prizePool = (Number(battle.entry_fee_bp) || 0) * traders.length;

  return (
    <div className="rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#1a1408] via-[#121018] to-[#0a0d16] p-4 text-xs space-y-3 shadow-2xl">
      <div className="flex items-center justify-between">
        <div className="font-extrabold text-amber-200 text-sm"><Flag className="w-4 h-4 inline" /> Battle Result — {battle.title}</div>
        <div className="rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">FINAL LOCKED</div>
      </div>

      {winner && (
        <div className="rounded-xl border border-amber-400/60 bg-gradient-to-r from-amber-400/20 via-yellow-400/15 to-amber-400/20 px-4 py-3 text-center">
          <div className="text-[10px] uppercase tracking-wider text-amber-300 font-extrabold"><Crown className="w-4 h-4 inline" /> CHAMPION</div>
          <div className="text-lg font-extrabold text-white mt-1">#{winner.user_id} {winner.nickname}</div>
          <div className="text-xs text-amber-200 mt-1">
            Final Balance: <span className="font-bold">Rs.{Number(winner.final_balance || 0).toLocaleString()}</span>{" "}
            <span className={Number(winner.pnl) >= 0 ? "text-emerald-400" : "text-rose-400"}>
              ({Number(winner.pnl) >= 0 ? "+" : ""}Rs.{Number(winner.pnl).toLocaleString()})
            </span>
          </div>
          {prizePool > 0 && (
            <div className="mt-1.5 text-xs font-extrabold text-emerald-300">🏆 Prize: {prizePool.toLocaleString()} BP credited</div>
          )}
        </div>
      )}

      {(second || third) && (
        <div className="grid grid-cols-2 gap-2">
          {second && (
            <div className="rounded-xl border border-slate-500/40 bg-slate-500/10 px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-extrabold">Runner-up</div>
              <div className="text-sm font-bold text-white mt-1">#{second.user_id} {second.nickname}</div>
              <div className="text-[11px] text-slate-300 mt-0.5">Rs.{Number(second.final_balance || 0).toLocaleString()}</div>
            </div>
          )}
          {third && (
            <div className="rounded-xl border border-amber-700/40 bg-amber-700/10 px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-amber-500 font-extrabold">Third</div>
              <div className="text-sm font-bold text-white mt-1">#{third.user_id} {third.nickname}</div>
              <div className="text-[11px] text-slate-300 mt-0.5">Rs.{Number(third.final_balance || 0).toLocaleString()}</div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2 text-center">
          <div className="text-[10px] text-slate-400">Traders</div>
          <div className="font-bold text-white">{traders.length}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2 text-center">
          <div className="text-[10px] text-slate-400">Total Trades</div>
          <div className="font-bold text-white">{totalTrades}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2 text-center">
          <div className="text-[10px] text-slate-400">Total PnL</div>
          <div className={`font-bold ${totalPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {totalPnl >= 0 ? "+" : ""}Rs.{totalPnl.toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}
