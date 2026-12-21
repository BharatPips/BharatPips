'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface BattleChatMessage {
  id: string;
  sender_user_id: string | null;
  sender_code: string;
  sender_role: 'admin' | 'trader' | 'spectator' | 'system';
  message_type: 'user' | 'breach_alert' | 'system';
  body: string;
  created_at: string;
}

interface BattleChatRoomProps {
  battleId: string;
  currentUserId: string;
  isMuted: boolean;
  isBlocked: boolean;
  messages: BattleChatMessage[];
  blockedUserIds: string[];
  onSendMessage: (body: string) => Promise<void> | void;
  onSendFriendRequest: (targetUserId: string) => Promise<void> | void;
}

export function BattleChatRoom({
  battleId,
  currentUserId,
  isMuted,
  isBlocked,
  messages,
  blockedUserIds,
  onSendMessage,
  onSendFriendRequest,
}: BattleChatRoomProps) {
  const draftKey = `vip_chat_draft_${battleId}_${currentUserId}`;
  const [draft, setDraft] = useState<string>('');
  const [profileUser, setProfileUser] = useState<{
    userId: string;
    code: string;
    role: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(draftKey);
      if (saved) setDraft(saved);
    } catch {
      // ignore storage errors
    }
  }, [draftKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(draftKey, draft);
    } catch {
      // ignore storage errors
    }
  }, [draft, draftKey]);

  const visibleMessages = useMemo(
    () =>
      messages.filter(
        (m) => !m.sender_user_id || !blockedUserIds.includes(m.sender_user_id)
      ),
    [messages, blockedUserIds]
  );

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [visibleMessages.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || isMuted || isBlocked || sending) return;
    setSending(true);
    try {
      await onSendMessage(text);
      setDraft('');
      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="bg-[#111317] border border-white/[0.08] p-3 flex flex-col gap-2.5 text-xs">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
        <span className="uppercase tracking-[0.12em] text-white/70 font-mono">
          Common Battle Chat
        </span>
        <span className="text-[10px] font-mono text-white/45">
          {visibleMessages.length} msgs
        </span>
      </div>

      <div
        ref={listRef}
        className="h-56 overflow-y-auto space-y-1.5 pr-1 font-mono tabular-nums"
      >
        {visibleMessages.map((msg) => {
          const isBreach = msg.message_type === 'breach_alert';
          return (
            <div
              key={msg.id}
              className={`px-2.5 py-1.5 border ${
                isBreach
                  ? 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#FCA5A5]'
                  : 'border-white/[0.05] bg-[#0A0B0D]'
              }`}
            >
              <button
                type="button"
                disabled={!msg.sender_user_id}
                onClick={() =>
                  msg.sender_user_id &&
                  setProfileUser({
                    userId: msg.sender_user_id,
                    code: msg.sender_code,
                    role: msg.sender_role,
                  })
                }
                className="text-[#C8A96A] font-semibold mr-1.5 hover:underline disabled:no-underline"
              >
                {msg.sender_code}
              </button>
              <span className="text-[10px] uppercase text-white/45 mr-2">
                [{msg.sender_role}]
              </span>
              <span>{msg.body}</span>
            </div>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isMuted || isBlocked || sending}
          placeholder={
            isBlocked
              ? 'Chat blocked by admin.'
              : isMuted
                ? 'You are muted in this battle.'
                : 'Message battle room...'
          }
          className="flex-1 bg-[#0A0B0D] border border-white/[0.12] px-2.5 py-1.5 text-xs font-mono disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isMuted || isBlocked || sending}
          className="px-3 py-1.5 bg-[#C8A96A] text-[#0A0B0D] font-semibold disabled:opacity-40"
        >
          Send
        </button>
      </form>

      {profileUser && (
        <div className="bg-[#171A21] border border-[#C8A96A]/40 p-2.5 flex items-center justify-between font-mono">
          <div>
            <span className="text-[#C8A96A] font-semibold">{profileUser.code}</span>
            <span className="ml-2 uppercase text-white/60">{profileUser.role}</span>
          </div>
          <div className="flex gap-2">
            {profileUser.userId !== currentUserId && (
              <button
                type="button"
                onClick={() => {
                  void onSendFriendRequest(profileUser.userId);
                  setProfileUser(null);
                }}
                className="px-2 py-1 bg-[#10B981] text-[#0A0B0D] font-semibold text-[11px]"
              >
                Add Friend
              </button>
            )}
            <button
              type="button"
              onClick={() => setProfileUser(null)}
              className="px-2 py-1 border border-white/[0.15] text-[11px]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </section>
  );
}