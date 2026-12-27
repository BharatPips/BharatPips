"use client";

import { useState } from "react";

interface Props {
  battleTitle: string;
  userId: string;
  defaultNickname: string;
  onSubmit: (input: { userId: string; nickname: string; passcode: string }) => void;
  onClose: () => void;
  busy?: boolean;
}

export function JoinModal({ battleTitle, userId, defaultNickname, onSubmit, onClose, busy }: Props) {
  const [uid, setUid] = useState(userId || "");
  const [nickname, setNickname] = useState(defaultNickname || userId || "");
  const [passcode, setPasscode] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-md space-y-3 rounded-2xl border border-amber-400/40 bg-[#0f172a] p-5 text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="font-bold text-white">Join: {battleTitle}</div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <div className="space-y-1">
          <label className="text-slate-400">User ID (BP*** — Admin / Trader / Spectator)</label>
          <input
            value={uid}
            onChange={(e) => setUid(e.target.value.toUpperCase())}
            placeholder="BP002"
            autoComplete="off"
            data-lpignore="true"
            spellCheck={false}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white font-mono"
          />
          <div className="text-[10px] text-slate-500">Apni BP ID edit kar sakte ho (3 roles / accounts test & access ke liye)</div>
        </div>

        <div className="space-y-1">
          <label className="text-slate-400">Nickname (battle me show hoga)</label>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={40}
            autoComplete="off"
            data-lpignore="true"
            spellCheck={false}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          />
        </div>

        <div className="space-y-1">
          <label className="text-slate-400">Passcode (Trader / Spectator)</label>
          <input
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            type="password"
            autoComplete="new-password"
            data-lpignore="true"
            autoFocus
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          />
          <div className="text-[10px] text-slate-500">Passcode se role auto-detect hoga (TRADER / SPECTATOR)</div>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            disabled={busy || !passcode.trim() || !uid.trim()}
            onClick={() => onSubmit({
              userId: uid.trim().toUpperCase(),
              nickname: nickname.trim() || uid.trim().toUpperCase(),
              passcode: passcode.trim(),
            })}
            className="flex-1 rounded-xl bg-emerald-400 px-4 py-2 font-bold text-slate-950 disabled:opacity-50"
          >
            {busy ? "Joining..." : "Join"}
          </button>
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 px-4 py-2 text-slate-300">Cancel</button>
        </div>
      </div>
    </div>
  );
}
