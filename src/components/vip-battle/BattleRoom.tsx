"use client";

import { useEffect, useMemo, useState } from "react";
import type { VipBattleRow, VipParticipantRow } from "./types";
import { TraderDashboard } from "./TraderDashboard";
import { SpectatorRankBoard } from "./SpectatorRankBoard";

interface Props {
  battle: VipBattleRow;
  participant: VipParticipantRow;
  onBack: () => void;
  onBreach?: () => void;
}

function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function BattleRoom({ battle, participant, onBack, onBreach }: Props) {
  const isTrader = participant.role === "TRADER";
  const breached = participant.status === "BREACHED";
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const remainingSec = useMemo(() => {
    const now = Date.now();
    if (battle.status === "LIVE" && battle.ends_at) return Math.max(0, Math.floor((new Date(battle.ends_at).getTime() - now) / 1000));
    if (battle.status === "PAUSED" && battle.paused_remaining_sec != null) return Number(battle.paused_remaining_sec) || 0;
    if (battle.status === "LOBBY") return Number(battle.duration_seconds) || 0;
    return 0;
  }, [battle.status, battle.ends_at, battle.paused_remaining_sec, battle.duration_seconds, tick]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#0d1320] p-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onBack} className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-300">← Back</button>
          <span className="font-bold text-white">{battle.title}</span>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-amber-300">{battle.status}</span>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-emerald-300">{battle.leverage}x</span>
          <span className="rounded-full bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-white">⏱ {fmtTime(remainingSec)}</span>
          <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${isTrader ? "bg-emerald-500/20 text-emerald-300" : "bg-sky-500/20 text-sky-300"}`}>
            {participant.role}
          </span>
        </div>
        <div className="text-slate-400">
          <span className="font-mono text-amber-300">{participant.user_id}</span> ({participant.nickname})
        </div>
      </div>

      {breached && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          BREACHED: {participant.breach_reason || "Rule violation"} — trading disabled, rank bottom.
        </div>
      )}

      {isTrader ? (
        <TraderDashboard battle={battle} participant={participant} onBreach={onBreach} />
      ) : (
        <SpectatorRankBoard battle={battle} userId={participant.user_id} nickname={participant.nickname} />
      )}
    </div>
  );
}
