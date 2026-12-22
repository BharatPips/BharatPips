'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, MessageSquare, Send, UserPlus, Check, X } from 'lucide-react';

interface LobbyBattle {
  id: string;
  title: string;
  tier: string;
  mode: string;
  status: string;
  visibility: string;
  traderCount: number;
  spectatorCount: number;
  participants: Array<{ userId: string; displayName: string; role: string; breached: boolean }>;
}

interface RequestRow {
  id: string;
  from_user_id: string;
  to_user_id: string;
  note: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

interface MsgRow {
  id: number;
  sender_user_id: string;
  sender_name: string;
  body: string;
}

export function VipBattleSocialHub({ currentUserId = 'BP002', currentName = 'Trader' }: { currentUserId?: string; currentName?: string }) {
  const [battles, setBattles] = useState<LobbyBattle[]>([]);
  const [activeId, setActiveId] = useState('');
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [messages, setMessages] = useState<MsgRow[]>([]);
  const [toUserId, setToUserId] = useState('BP001');
  const [note, setNote] = useState('');
  const [msgText, setMsgText] = useState('');

  const load = useCallback(async () => {
    const qs = activeId ? `?battleId=${encodeURIComponent(activeId)}` : '';
    const res = await fetch(`/api/vip-battle/social${qs}`, { cache: 'no-store' });
    const data = await res.json();
    if (data?.ok) {
      setBattles(data.battles ?? []);
      if (!activeId && data.activeBattleId) setActiveId(data.activeBattleId);
      setRequests(data.requests ?? []);
      setMessages(data.messages ?? []);
    }
  }, [activeId]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 3000);
    return () => clearInterval(t);
  }, [load]);

  const sendRequest = async () => {
    if (!activeId || !toUserId.trim()) return;
    await fetch('/api/vip-battle/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SEND_REQUEST', battleId: activeId, fromUserId: currentUserId, toUserId, note }),
    });
    setNote('');
    await load();
  };

  const respondRequest = async (requestId: string, status: 'ACCEPTED' | 'REJECTED') => {
    await fetch('/api/vip-battle/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'RESPOND_REQUEST', battleId: activeId, requestId, status }),
    });
    await load();
  };

  const sendMessage = async () => {
    if (!activeId || !msgText.trim()) return;
    await fetch('/api/vip-battle/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SEND_MSG', battleId: activeId, senderUserId: currentUserId, senderName: currentName, body: msgText }),
    });
    setMsgText('');
    await load();
  };

  const activeBattle = battles.find((b) => b.id === activeId) ?? null;

  return (
    <div className="space-y-4 text-slate-100">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {battles.map((b) => (
          <div
            key={b.id}
            onClick={() => setActiveId(b.id)}
            className={`cursor-pointer rounded-2xl border p-4 space-y-2 ${
              b.id === activeId ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-[#0d111a]'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-amber-300">{b.tier} · {b.mode}</span>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono">{b.status}</span>
            </div>
            <div className="text-sm font-black text-white">{b.title}</div>
            <div className="flex items-center gap-3 text-xs text-slate-300 font-mono">
              <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-emerald-400" /> {b.traderCount} traders</span>
              <span>{b.spectatorCount} watching</span>
            </div>
            <div className="flex gap-2 pt-1 text-xs">
              <Link href={`/vip-battle/${b.id}`} className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-slate-950">Join Trader</Link>
              <Link href={`/vip-battle/${b.id}/spectate`} className="rounded-lg border border-slate-700 px-3 py-1 font-semibold">Spectate</Link>
            </div>
          </div>
        ))}
      </div>

      {activeBattle && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Peer Requests */}
          <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-4 space-y-3 text-xs">
            <div className="font-bold text-amber-300 flex items-center gap-1.5"><UserPlus className="h-4 w-4" /> Peer Requests ({activeBattle.title})</div>
            <div className="flex gap-2">
              <input value={toUserId} onChange={(e) => setToUserId(e.target.value)} placeholder="Target ID (e.g. BP001)" className="w-32 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1.5 font-mono" />
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Request note..." className="flex-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1.5" />
              <button type="button" onClick={() => void sendRequest()} className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950">Send</button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {requests.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg bg-[#141b29] px-3 py-2">
                  <span><strong className="font-mono">{r.from_user_id}</strong> → <strong className="font-mono">{r.to_user_id}</strong> {r.note ? `· ${r.note}` : ''} <span className="text-amber-300">[{r.status}]</span></span>
                  {r.status === 'PENDING' && r.to_user_id === currentUserId && (
                    <div className="flex gap-1">
                      <button type="button" onClick={() => void respondRequest(r.id, 'ACCEPTED')} className="rounded bg-emerald-500 p-1 text-slate-950"><Check className="h-3 w-3" /></button>
                      <button type="button" onClick={() => void respondRequest(r.id, 'REJECTED')} className="rounded bg-rose-500 p-1 text-white"><X className="h-3 w-3" /></button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Room Chat */}
          <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-4 space-y-3 text-xs">
            <div className="font-bold text-emerald-400 flex items-center gap-1.5"><MessageSquare className="h-4 w-4" /> Battle Room Chat</div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {messages.map((m) => (
                <div key={m.id} className="rounded-lg bg-[#141b29] px-3 py-2">
                  <strong className="text-amber-300 mr-1.5">{m.sender_name} ({m.sender_user_id}):</strong>
                  <span>{m.body}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Type message..." className="flex-1 rounded-lg border border-slate-700 bg-[#141b29] px-3 py-1.5" />
              <button type="button" onClick={() => void sendMessage()} className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950"><Send className="h-3.5 w-3.5" /> Send</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}