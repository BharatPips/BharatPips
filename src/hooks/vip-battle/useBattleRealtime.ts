'use client';

import { useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface RealtimeState {
  connected: boolean;
  reconnecting: boolean;
  lastSyncedAt: string | null;
  revision: number;
}

export function useBattleRealtime(
  supabase: SupabaseClient | null,
  battleId: string | null,
  onSync: () => Promise<void> | void
) {
  const [state, setState] = useState<RealtimeState>({
    connected: false,
    reconnecting: false,
    lastSyncedAt: null,
    revision: 0,
  });

  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  useEffect(() => {
    if (!supabase || !battleId) return;
    let active = true;

    const triggerSync = async () => {
      if (!active) return;
      try {
        await onSyncRef.current();
        if (!active) return;
        setState((prev) => ({
          connected: true,
          reconnecting: false,
          lastSyncedAt: new Date().toISOString(),
          revision: prev.revision + 1,
        }));
      } catch {
        if (!active) return;
        setState((prev) => ({ ...prev, reconnecting: true }));
      }
    };

    void triggerSync();

    const channel = supabase
      .channel(`vip-battle:${battleId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vip_battles', filter: `id=eq.${battleId}` },
        () => void triggerSync()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'battle_participants', filter: `battle_id=eq.${battleId}` },
        () => void triggerSync()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'battle_trades', filter: `battle_id=eq.${battleId}` },
        () => void triggerSync()
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'battle_chat_messages', filter: `battle_id=eq.${battleId}` },
        () => void triggerSync()
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === 'SUBSCRIBED') {
          setState((prev) => ({ ...prev, connected: true, reconnecting: false }));
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setState((prev) => ({ ...prev, connected: false, reconnecting: true }));
        }
      });

    const handleOnline = () => void triggerSync();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void triggerSync();
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
      void supabase.removeChannel(channel);
    };
  }, [supabase, battleId]);

  return state;
}