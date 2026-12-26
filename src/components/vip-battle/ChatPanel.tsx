"use client";

import { useEffect, useRef, useState } from "react";
import type { VipChatRow } from "./types";
import { vipFetch } from "./types";

interface Props {
  battleId: string;
  userId: string;
  nickname: string;
  onUserClick?: (bpId: string) => void;
}

const ROLE_STYLE: Record<string, string> = {
  ADMIN: "bg-amber-400/20 text-amber-300 border-amber-400/40",
  TRADER: "bg-emerald-400/20 text-emerald-300 border-emerald-400/40",
  SPECTATOR: "bg-sky-400/20 text-sky-300 border-sky-400/40",
};

function shortId(id: string) {
  if (/^BP\d+$/i.test(id)) return id.toUpperCase();
  return id.slice(0, 8).toUpperCase();
}

export function ChatPanel({ battleId, userId, nickname, onUserClick }: Props) {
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
    const t = setInterval(load, 1500);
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
      setText("");
      return;
    }
    sendTimesRef.current.push(now);
    setBusy(true);
    try {
      const r = await vipFetch<{ message: VipChatRow }>(`/api/vip-battle/${battleId}/chat`, {
        method: "POST",
        body: { message: msg, nickname: shortId(nickname) },
      });
      if (r.ok && r.data?.message) setMessages((m) => [...m, r.data!.message]);
      setText("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col h-96 rounded-2xl border border-amber-400/20 bg-gradient-to-b from-[#0c1220] to-[#080c14] shadow-lg overflow-hidden text-xs">
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#0f1628] px-3 py-2">
        <div className="flex items-center gap-2 font-extrabold text-amber-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          VIP Battle Chat
        </div>
        <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-400">
          {messages.length} msgs
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {messages.length === 0 && (
          <div className="text-center text-slate-500 py-6">Koi message nahi. Pehla message bhejo.</div>
        )}
        {messages.map((m) => {
          const isMe = m.user_id === userId;
          const isSys = m.is_system;
          if (isSys) {
            return (
              <div key={m.id} className="flex justify-center">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] ${
                    m.is_breach
                      ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                      : m.is_warning
                      ? "border-amber-400/40 bg-amber-400/15 text-amber-200"
                      : "border-slate-700 bg-slate-900 text-slate-400"
                  }`}
                >
                  {m.message}
                </span>
              </div>
            );
          }
          return (
            <div key={m.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className={`rounded border px-1.5 py-0.2 text-[9px] font-bold ${ROLE_STYLE[m.role] || "bg-slate-800 text-slate-300 border-slate-700"}`}>
                  {m.role}
                </span>
                <button
                  type="button"
                  onClick={() => onUserClick?.(m.user_id)}
                  className="font-mono text-[10px] font-bold text-amber-300 hover:underline"
                  title="View Profile"
                >
                  {shortId(m.user_id)}
                </button>
                {m.nickname && shortId(m.nickname) !== shortId(m.user_id) && (
                  <span className="text-[10px] text-slate-400 max-w-[120px] truncate">{m.nickname}</span>
                )}
              </div>
              <div
                className={`max-w-[85%] break-words whitespace-pre-wrap rounded-2xl px-3 py-1.5 text-xs ${
                  isMe
                    ? "bg-emerald-500/20 border border-emerald-400/30 text-emerald-50 rounded-br-sm"
                    : "bg-slate-800/90 border border-slate-700/80 text-slate-100 rounded-bl-sm"
                }`}
              >
                {m.message}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="flex items-center gap-2 border-t border-slate-800/80 bg-[#0b101b] p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(); }}
          placeholder="Message likho..."
          maxLength={500}
          className="flex-1 min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-amber-400/60"
        />
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={send}
          className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2 font-extrabold text-slate-950 disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}
