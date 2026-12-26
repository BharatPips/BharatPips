"use client";

import { useEffect, useRef, useState } from "react";
import type { VipChatRow } from "./types";
import { vipFetch } from "./types";

interface Props {
  battleId: string;
  userId: string;
  nickname: string;
}

const ROLE_TAG: Record<string, string> = {
  ADMIN: "bg-amber-400/20 text-amber-300",
  TRADER: "bg-emerald-400/20 text-emerald-300",
  SPECTATOR: "bg-sky-400/20 text-sky-300",
};

export function ChatPanel({ battleId, userId, nickname }: Props) {
  const [messages, setMessages] = useState<VipChatRow[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const sendTimesRef = useRef<number[]>([]);

  async function load() {
    const r = await vipFetch<{ messages: VipChatRow[] }>(`/api/vip-battle/${battleId}/chat`);
    if (r.ok && r.data?.messages) setMessages(r.data.messages);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [battleId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send() {
    const msg = text.trim();
    if (!msg || busy) return;
    const now = Date.now();
    sendTimesRef.current = sendTimesRef.current.filter((t) => now - t < 5000);
    if (sendTimesRef.current.length >= 10) {
      setMessages((m) => [...m, { id: "sys-" + now, battle_id: battleId, user_id: "SYSTEM", nickname: "System", role: "ADMIN", message: "Slow down — 10 msg / 5 sec limit.", is_system: true, is_warning: true, is_breach: false, created_at: new Date().toISOString() }]);
      return;
    }
    sendTimesRef.current.push(now);
    setBusy(true);
    try {
      const r = await vipFetch<{ message: VipChatRow }>(`/api/vip-battle/${battleId}/chat`, {
        method: "POST",
        body: { message: msg, nickname },
      });
      if (r.ok && r.data?.message) setMessages((m) => [...m, r.data!.message]);
      setText("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col h-80 rounded-2xl border border-slate-800 bg-[#0d1320] text-xs">
      <div className="border-b border-slate-800 px-3 py-2 font-bold text-amber-300">Battle Chat</div>
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {messages.length === 0 && <div className="text-slate-500">Koi message nahi. Pehla message bhejo.</div>}
        {messages.map((m) => (
          <div key={m.id} className="flex items-start gap-2">
            <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${ROLE_TAG[m.role] || "bg-slate-700 text-slate-300"}`}>{m.role}</span>
            <span className="font-mono text-amber-300">{m.user_id}</span>
            <span className="text-slate-500">({m.nickname})</span>
            <span className={m.is_breach ? "text-rose-300" : m.is_warning ? "text-amber-300" : "text-white"}>{m.message}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="flex gap-2 border-t border-slate-800 p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(); }}
          placeholder="Message likho..."
          maxLength={500}
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
        />
        <button type="button" disabled={busy || !text.trim()} onClick={send} className="rounded-xl bg-emerald-400 px-4 py-2 font-bold text-slate-950 disabled:opacity-50">
          Send
        </button>
      </div>
    </div>
  );
}
