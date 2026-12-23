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
    const res = await vipApi<{ messages?: BattleChatMessage[] }>('/api/vip-battle/social?battleId=' + encodeURIComponent(battleId));
    if (res.ok && Array.isArray(res.data?.messages)) {
      setMessages(res.data.messages);
    }
  }, [battleId]);

  useEffect(() => {
    void loadChat();
    const id = window.setInterval(() => void loadChat(), 2500);
    return () => window.clearInterval(id);
  }, [loadChat]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setError(null);
    const res = await vipApi('/api/vip-battle/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ battleId, senderId, senderName, senderRole, message: trimmed }),
    });
    if (!res.ok) {
      setError(res.error ?? 'Chat send failed');
      return;
    }
    setText('');
    await loadChat();
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0c111b] p-4 text-slate-100">
      <div className="flex items-center justify-between">
        <span className="text-xs font-black uppercase tracking-wider text-amber-300">Battle Common Chat</span>
        <span className="text-[11px] text-slate-400">{battleId}</span>
      </div>
      <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
        {messages.map((m) => (
          <div key={m.id} className="rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-bold text-white">{m.sender_name} · {m.sender_role}</span>
              <span>{new Date(m.created_at).toLocaleTimeString()}</span>
            </div>
            <div className="mt-1 text-slate-200">{m.message}</div>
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
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
        />
        <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950">
          <Send className="h-3.5 w-3.5" /> Send
        </button>
      </form>
    </div>
  );
}