"use client";

import type { VipBattleRow, VipParticipantRow } from "./types";
import { TraderDashboard } from "./TraderDashboard";
import { SpectatorRankBoard } from "./SpectatorRankBoard";

interface Props {
  battle: VipBattleRow;
  participant: VipParticipantRow;
  onBack: () => void;
}

export function BattleRoom({ battle, participant, onBack }: Props) {
  const isTrader = participant.role === "TRADER";
  const breached = participant.status === "BREACHED";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#0d1320] p-3 text-xs">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBack} className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-300">← Back</button>
          <span className="font-bold text-white">{battle.title}</span>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-amber-300">{battle.status}</span>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-emerald-300">{battle.leverage}x</span>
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
          Breached: {participant.breach_reason || "Rule violation"} — trading disabled.
        </div>
      )}

      {isTrader ? (
        <TraderDashboard battle={battle} userId={participant.user_id} nickname={participant.nickname} />
      ) : (
        <SpectatorRankBoard battle={battle} userId={participant.user_id} nickname={participant.nickname} />
      )}
    </div>
  );
}
