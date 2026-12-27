"use client";

import { useState } from "react";
import type { VipBattleRow } from "./types";

interface Props {
  battles: VipBattleRow[];
  userId: string;
  defaultNickname: string;
  onSubmit: (battleId: string, nickname: string, passcode: string, userId?: string) => void;
  busy?: boolean;
}

export function JoinByPasscode({ battles, userId, defaultNickname, onSubmit, busy }: Props) {
  const [battleId, setBattleId] = useState("");
  const [uid, setUid] = useState(userId || "");
  const [nickname, setNickname] = useState(defaultNickname || userId || "");
  const [passcode, setPasscode] = useState("");

  const active = battles.filter((b) => b.status === "LOBBY" || b.status === "LIVE");

  return (
    <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1320] p-4 text-xs">
      <div className="font-bold text-white">Join by Passcode</div>
      <div className="space-y-1">
        <label className="text-slate-400">Battle chuno</label>
        <select value={battleId} onChange={(e) => setBattleId(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white">
          <option value="">-- Select --</option>
          {active.map((b) => (
            <option key={b.id} value={b.id}>{b.title} ({b.status})</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-slate-400">User ID (BP*** editable)</label>
        <input value={uid} onChange={(e) => setUid(e.target.value.toUpperCase())} placeholder="BP002" autoComplete="off" data-lpignore="true" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white font-mono" />
      </div>
      <div className="space-y-1">
        <label className="text-slate-400">Nickname</label>
        <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={40} autoComplete="off" data-lpignore="true" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
      </div>
      <div className="space-y-1">
        <label className="text-slate-400">Passcode</label>
        <input value={passcode} onChange={(e) => setPasscode(e.target.value)} type="password" autoComplete="new-password" data-lpignore="true" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
      </div>
      <button type="button" disabled={busy || !battleId || !passcode.trim() || !uid.trim()} onClick={() => onSubmit(battleId, nickname.trim() || uid.trim().toUpperCase(), passcode.trim(), uid.trim().toUpperCase())} className="rounded-xl bg-emerald-400 px-4 py-2 font-bold text-slate-950 disabled:opacity-50">
        {busy ? "Joining..." : "Join"}
      </button>
    </div>
  );
}
