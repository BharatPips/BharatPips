'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Eye } from 'lucide-react';
import { vipApi } from '@/lib/vip-battle/client';
import { computeBattleClock } from '@/lib/vip-battle/clock';
import { BattleRecord } from '@/lib/vip-battle/types';
import { BattleChatPanel } from './BattleChatPanel';

interface LeaderboardRow {
  userId: string;
  displayName: string;
  equityInr: number;
  pnlInr: number;
  slStrikes: number;
  breached: boolean;
}

interface Props {
  battleId: string;
}

export function SpectatorBoard({ battleId }: Props) {
  const [battle, setBattle] = useState<BattleRecord | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadBoard = useCallback(async () => {
    const res = await vipApi<{ battle?: BattleRecord; leaderboard?: LeaderboardRow[] }>('/api/vip-battle/spectator?battleId=' + encodeURIComponent(battleId));
    if (res.ok && res.data) {
      if (res.data.battle) setBattle(res.data.battle);
      if (Array.isArray(res.data.leaderboard)) setRows(res.data.leaderboard);
    }
  }, [battleId]);

  useEffect(() => {
    void loadBoard();
    const poll = window.setInterval(() => void loadBoard(), 2000);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [loadBoard]);

  const clock = computeBattleClock(battle, nowMs);

  return (
    <div className="space-y-4 rounded-2xl border border-amber-500/30 bg-[#07090f] p-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0c111b] p-4">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-amber-400" />
          <span className="text-base font-black text-white">{battle?.title ?? battleId}</span>
          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
            {clock.isEnded ? 'RANK LOCKED' : clock.isLocking ? 'LOCKING ' + clock.lockRemainingSec + 's' : (battle?.status ?? 'LOBBY')}
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-sm font-black text-emerald-300">
          <Clock className="h-4 w-4" />
          {clock.isLocking ? 'LOCK ' + clock.lockRemainingSec + 's' : clock.formatted}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0c111b] p-4 lg:col-span-2">
          <div className="text-xs font-bold uppercase text-slate-400">Live Standings</div>
          {rows.map((r, idx) => (
            <div key={r.userId} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
              <div className="font-bold text-white">#{idx + 1} {r.displayName} ({r.userId})</div>
              <div className="text-slate-300">₹{Number(r.equityInr).toFixed(0)} · Strikes {r.slStrikes}/3 {r.breached ? '· BREACHED' : ''}</div>
            </div>
          ))}
          {rows.length === 0 && <div className="text-xs text-slate-500">Waiting for participants...</div>}
        </div>
        <BattleChatPanel battleId={battleId} senderId="SPEC-01" senderName="Spectator" senderRole="SPECTATOR" />
      </div>
    </div>
  );
}