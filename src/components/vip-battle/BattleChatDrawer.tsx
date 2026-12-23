"use client";

import React, { useState } from "react";

export type ChatRole = "ADMIN" | "TRADER" | "SPECTATOR";

export interface ChatUserProfile {
  fixedId: string;
  nickname: string;
  role: ChatRole;
  bio?: string;
  battlesPlayed: number;
  wins: number;
  bestRank: number;
  biggestComebackPct: number;
}

export interface BattleMessage {
  id: string;
  fixedId: string;
  nickname: string;
  role: ChatRole;
  text: string;
  time: string;
  profile: ChatUserProfile;
}

const ROLE_BADGE: Record<ChatRole, string> = {
  ADMIN: "border-amber-400/50 bg-amber-500/15 text-amber-200",
  TRADER: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
  SPECTATOR: "border-purple-400/50 bg-purple-500/15 text-purple-200",
};

export function BattleChatDrawer({
  messages,
  onSend,
}: {
  messages: BattleMessage[];
  onSend: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const [selectedProfile, setSelectedProfile] = useState<ChatUserProfile | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    setDraft("");
    await onSend(clean);
  }

  return (
    <div className="flex h-full flex-col rounded-xl border border-white/10 bg-[#0E131B] p-3 text-slate-100">
      <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          Battle Room Chat
        </h3>
        <span className="text-[10px] text-slate-400">Click ID for profile</span>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
        {messages.map((m) => (
          <div key={m.id} className="rounded-lg border border-white/10 bg-[#090D14] p-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedProfile(m.profile)}
                className="font-mono font-bold text-cyan-300 hover:underline"
              >
                {m.fixedId}
              </button>
              <span className="font-medium text-white">{m.nickname}</span>
              <span className={`rounded border px-1.5 py-0.5 text-[10px] ${ROLE_BADGE[m.role]}`}>
                {m.role}
              </span>
              <span className="ml-auto text-[10px] text-slate-500">{m.time}</span>
            </div>
            <p className="mt-1 text-slate-200">{m.text}</p>
          </div>
        ))}
      </div>

      <form onSubmit={handleSend} className="mt-2 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Send room message..."
          className="flex-1 rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-xs text-white"
        />
        <button
          type="submit"
          className="rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950"
        >
          Send
        </button>
      </form>

      {selectedProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0B0F17] p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs text-cyan-300">{selectedProfile.fixedId}</p>
                <h4 className="text-lg font-semibold text-white">{selectedProfile.nickname}</h4>
                <span className={`mt-1 inline-block rounded border px-2 py-0.5 text-[10px] ${ROLE_BADGE[selectedProfile.role]}`}>
                  {selectedProfile.role}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="rounded-lg border border-white/15 px-2 py-1 text-xs text-slate-300"
              >
                Close
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-300">
              {selectedProfile.bio?.trim() ? selectedProfile.bio : "No bio saved."}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
              <div className="rounded-lg border border-white/10 bg-[#0E131B] p-2">
                <span className="block text-[10px] text-slate-400">BATTLES</span>
                {selectedProfile.battlesPlayed}
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0E131B] p-2">
                <span className="block text-[10px] text-slate-400">WINS</span>
                {selectedProfile.wins}
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0E131B] p-2">
                <span className="block text-[10px] text-slate-400">BEST RANK</span>
                #{selectedProfile.bestRank}
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0E131B] p-2">
                <span className="block text-[10px] text-slate-400">COMEBACK</span>
                +{selectedProfile.biggestComebackPct}%
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}