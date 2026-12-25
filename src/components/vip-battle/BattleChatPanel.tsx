'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { vipApi } from '@/lib/vip-battle/client';
import { BattleChatMessage, ParticipantRole } from '@/lib/vip-battle/types';

interface Props {
  battleId: string;
  senderId: string;
  senderName: string;
  senderRole: ParticipantRole;
}

export function BattleChatPanel({ battleId, senderId, senderName, senderRole }: Props) {
  const [messages, setMessages] = useState<BattleChatMessage[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadChat = useCallback(async () => {
    if (!battleId) return;
    const res = await vipApi<{ messages?: BattleChatMessage[] }>(
      '/api/vip-battle/social?battleId=' + encodeURIComponent(battleId)
    );
    if (res.ok && Array.isArray(res.data?.messages)) {
      const serverList = res.data.messages;
      setMessages((prev) => {
        if (serverList.length === 0 && prev.some((m) => m.id.startsWith('opt-'))) {
          return prev;
        }
        const map = new Map<string, BattleChatMessage>();
        for (const m of serverList) map.set(m.id, m);
        for (const p of prev) {
          if (p.id.startsWith('opt-') && !Array.from(map.values()).some((s) => s.message === p.message && s.sender_id === p.sender_id)) {
            map.set(p.id, p);
          }
        }
        return Array.from(map.values());
      });
    }
  }, [battleId]);

  useEffect(() => {
    void loadChat();
    const id = window.setInterval(() => void loadChat(), 2000);
    return () => window.clearInterval(id);
  }, [loadChat]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !battleId) return;
    setError(null);

    const optId = 'opt-' + Date.now().toString(36);
    const optimistic: BattleChatMessage = {
      id: optId,
      battle_id: battleId,
      sender_id: senderId,
      sender_name: senderName,
      sender_role: senderRole,
      message: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setText('');

    const res = await vipApi<{ message?: BattleChatMessage }>('/api/vip-battle/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ battleId, senderId, senderName, senderRole, message: trimmed }),
    });
    if (!res.ok) {
      setError(res.error ?? 'Chat send failed');
      return;
    }
    if (res.data?.message) {
      const saved = res.data.message;
      setMessages((prev) => prev.map((m) => (m.id === optId ? saved : m)));
    }
    await loadChat();
  }

  return (
    <div className="min-w-0 space-y-3 rounded-2xl border border-slate-800 bg-[#0c111b] p-4 text-slate-100">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-black uppercase tracking-wider text-amber-300">Battle Common Chat</span>
        <span className="truncate text-[11px] text-slate-400">{battleId}</span>
      </div>
      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {messages.map((m) => (
          <div key={m.id} className="rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-bold text-white">{m.sender_name} · {m.sender_role}</span>
              <span>{new Date(m.created_at).toLocaleTimeString()}</span>
            </div>
            <div className="mt-1 break-words text-slate-200">{m.message}</div>
          </div>
        ))}
        {messages.length === 0 && <div className="text-xs text-slate-500">No messages yet in this battle room.</div>}
      </div>
      {error && <div className="text-xs text-rose-300">{error}</div>}
      <form onSubmit={(e) => void sendMessage(e)} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message Admin, Traders & Spectators..."
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
        />
        <button type="submit" className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950">
          <Send className="h-3.5 w-3.5" /> Send
        </button>
      </form>
    </div>
  );
}