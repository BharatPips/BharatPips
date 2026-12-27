"use client";
import { Timer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { VipBattleRow, VipParticipantRow } from "./types";
import { TraderDashboard } from "./TraderDashboard";
import { SpectatorRankBoard } from "./SpectatorRankBoard";
import { BattleResultSummary } from "./BattleResultSummary";

interface Props {
  battle: VipBattleRow;
  participant: VipParticipantRow;
  onBack: () => void;
  onBreach?: () => void;
  onUserClick?: (bpId: string) => void;
  isAdmin?: boolean;
}

function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function BattleRoom({ battle, participant, onBack, onBreach, onUserClick, isAdmin }: Props) {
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

  const urgent = remainingSec > 0 && remainingSec <= 300;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-[#121a2e] via-[#0d1322] to-[#121a2e] p-3 text-xs shadow-lg">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onBack} className="rounded-lg bg-slate-800/90 px-2.5 py-1 text-slate-300 hover:text-white">← Back</button>
          <span className="font-extrabold text-amber-200 tracking-wide">{battle.title}</span>
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">{battle.status}</span>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">{battle.leverage}x</span>
          <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${urgent ? "bg-rose-500/20 text-rose-300 animate-pulse border border-rose-500/40" : "bg-slate-900 border border-slate-700 text-white"}`}>
            <Timer className="w-3 h-3 inline" /> {fmtTime(remainingSec)}
          </span>
          <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${isTrader ? "bg-emerald-500/20 text-emerald-300" : "bg-sky-500/20 text-sky-300"}`}>
            {participant.role}
          </span>
        </div>
        <div className="text-slate-400">
          <button type="button" onClick={() => onUserClick?.(participant.user_id)} className="font-mono text-amber-300 hover:underline">
            #{participant.user_id}
          </button>{" "}
          ({participant.nickname})
        </div>
      </div>

      {["ENDED", "ARCHIVED"].includes(battle.status) && <BattleResultSummary battle={battle} />}

      {breached && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 font-bold">
          BREACHED: {participant.breach_reason || "Rule violation"} — trading disabled, rank bottom.
        </div>
      )}

      {isTrader ? (
        <TraderDashboard battle={battle} participant={participant} onBreach={onBreach} onUserClick={onUserClick} />
      ) : (
        <SpectatorRankBoard battle={battle} userId={participant.user_id} nickname={participant.nickname} onUserClick={onUserClick} isAdmin={isAdmin} />
      )}
    </div>
  );
}

