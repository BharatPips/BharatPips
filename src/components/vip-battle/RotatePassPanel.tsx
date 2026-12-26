"use client";

import { useState } from "react";

interface Props {
  battleId: string;
  battleTitle: string;
  onRotate: (battleId: string, traderPass: string, spectatorPass: string) => void;
  busy?: boolean;
}

export function RotatePassPanel({ battleId, battleTitle, onRotate, busy }: Props) {
  const [traderPass, setTraderPass] = useState("");
  const [spectatorPass, setSpectatorPass] = useState("");

  return (
    <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#0d1320] p-4 text-xs">
      <div className="font-bold text-amber-300">Rotate Passcodes: {battleTitle}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input value={traderPass} onChange={(e) => setTraderPass(e.target.value)} placeholder="New Trader Passcode" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
        <input value={spectatorPass} onChange={(e) => setSpectatorPass(e.target.value)} placeholder="New Spectator Passcode" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
      </div>
      <button type="button" disabled={busy || !traderPass.trim() || !spectatorPass.trim()} onClick={() => onRotate(battleId, traderPass.trim(), spectatorPass.trim())} className="rounded-xl bg-amber-400 px-4 py-2 font-bold text-slate-950 disabled:opacity-50">
        Rotate
      </button>
    </div>
  );
}
