"use client";

import type { VipParticipantRow } from "./types";

interface Props {
  participants: VipParticipantRow[];
  onKick: (userId: string) => void;
  busy?: boolean;
}

export function ParticipantsPanel({ participants, onKick, busy }: Props) {
  const traders = participants.filter((p) => p.role === "TRADER");
  const spectators = participants.filter((p) => p.role === "SPECTATOR");

  return (
    <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#0d1320] p-4 text-xs">
      <div className="font-bold text-amber-300">Participants ({participants.length})</div>

      <div>
        <div className="text-slate-400 mb-1">Traders ({traders.length})</div>
        {traders.length === 0 ? <div className="text-slate-500">Koi trader nahi.</div> : traders.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 mb-1">
            <span><span className="font-mono text-amber-300">{p.user_id}</span> <span className="text-white">{p.nickname}</span> <span className={p.status === "BREACHED" ? "text-rose-400" : "text-emerald-400"}>[{p.status}]</span></span>
            <button type="button" disabled={busy} onClick={() => onKick(p.user_id)} className="rounded-lg bg-rose-600 px-2 py-0.5 text-white">Kick</button>
          </div>
        ))}
      </div>

      <div>
        <div className="text-slate-400 mb-1">Spectators ({spectators.length})</div>
        {spectators.length === 0 ? <div className="text-slate-500">Koi spectator nahi.</div> : spectators.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 mb-1">
            <span><span className="font-mono text-amber-300">{p.user_id}</span> <span className="text-white">{p.nickname}</span></span>
            <button type="button" disabled={busy} onClick={() => onKick(p.user_id)} className="rounded-lg bg-rose-600 px-2 py-0.5 text-white">Kick</button>
          </div>
        ))}
      </div>
    </div>
  );
}
