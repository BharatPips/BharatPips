"use client";

import { useEffect, useState } from "react";
import type { VipBattleRow, VipSnapshotRow } from "./types";
import { vipFetch } from "./types";

interface Props {
  battles: VipBattleRow[];
}

export function Leaderboard({ battles }: Props) {
  const ended = battles.filter((b) => b.status === "ENDED" || b.status === "ARCHIVED");
  const [battleId, setBattleId] = useState<string>("");
  const [rows, setRows] = useState<VipSnapshotRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!battleId) { setRows([]); return; }
    setLoading(true);
    vipFetch<{ snapshots: VipSnapshotRow[] }>(`/api/vip-battle/${battleId}/snapshot`)
      .then((r) => setRows(r.data?.snapshots || []))
      .finally(() => setLoading(false));
  }, [battleId]);

  return (
    <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1320] p-4 text-xs">
      <div className="font-bold text-white">Leaderboard</div>
      <select value={battleId} onChange={(e) => setBattleId(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white">
        <option value="">-- Ended battle select karo --</option>
        {ended.map((b) => (
          <option key={b.id} value={b.id}>{b.title} ({b.status})</option>
        ))}
      </select>

      {loading && <div className="text-slate-400">Loading...</div>}
      {!loading && battleId && rows.length === 0 && <div className="text-slate-400">Koi snapshot nahi.</div>}
      {!loading && rows.length > 0 && (
        <div className="space-y-1.5">
          {rows.map((r) => (
            <div key={r.user_id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 font-mono text-amber-300">#{r.rank}</span>
                <span className="font-mono text-amber-300">{r.user_id}</span>
                <span className="text-white">{r.nickname}</span>
              </div>
              <div className="flex items-center gap-3 text-slate-300">
                <span>PnL: <span className={r.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}>{r.pnl}</span></span>
                <span>Trades: {r.trades_count}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
