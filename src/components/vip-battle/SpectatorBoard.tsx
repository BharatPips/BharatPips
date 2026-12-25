'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, Eye } from 'lucide-react';
import { vipApi } from '@/lib/vip-battle/client';
import { computeBattleClock } from '@/lib/vip-battle/clock';
import {
  computeHoldSeconds,
  computePositionMarginInr,
  computeUnrealizedPnlInr,
  formatDurationCompact,
  LivePositionRow,
} from '@/lib/vip-battle/telemetry';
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
  const [trades, setTrades] = useState<LivePositionRow[]>([]);
  const [tickPulse, setTickPulse] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadBoard = useCallback(async () => {
    const res = await vipApi<{ battle?: BattleRecord; leaderboard?: LeaderboardRow[]; trades?: LivePositionRow[] }>(
      '/api/vip-battle/spectator?battleId=' + encodeURIComponent(battleId)
    );
    if (res.ok && res.data) {
      if (res.data.battle) setBattle(res.data.battle);
      if (Array.isArray(res.data.leaderboard)) setRows(res.data.leaderboard);
      if (Array.isArray(res.data.trades)) setTrades(res.data.trades);
    }
  }, [battleId]);

  useEffect(() => {
    void loadBoard();
    const poll = window.setInterval(() => void loadBoard(), 1500);
    const tick = window.setInterval(() => {
      setNowMs(Date.now());
      setTickPulse((p) => p + 1);
    }, 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [loadBoard]);

  const clock = computeBattleClock(battle, nowMs);
  const startCap = Number(battle?.starting_capital_inr ?? battle?.starting_capital ?? 100000);

  const liveStandings = useMemo(() => {
    const map = new Map<string, LeaderboardRow>();
    for (const r of rows) {
      map.set(r.userId, { ...r });
    }
    for (const tr of trades) {
      const existing = map.get(tr.userId) ?? {
        userId: tr.userId,
        displayName: tr.displayName ?? tr.userId,
        equityInr: startCap,
        pnlInr: 0,
        slStrikes: tr.slStrikes ?? 0,
        breached: (tr.slStrikes ?? 0) >= 3,
      };
      const drift = Math.sin((tickPulse + tr.entryPrice) * 0.15) * (tr.entryPrice * 0.0012);
      const mark = Number((tr.entryPrice + drift).toFixed(2));
      const uPnl = computeUnrealizedPnlInr({ ...tr, markPrice: mark });
      const totalPnl = Number(tr.realizedPnl ?? 0) + uPnl;
      existing.pnlInr = Number((existing.pnlInr + totalPnl).toFixed(2));
      existing.equityInr = Number((startCap + existing.pnlInr).toFixed(2));
      existing.slStrikes = Math.max(existing.slStrikes, tr.slStrikes ?? 0);
      existing.breached = existing.breached || existing.slStrikes >= 3;
      map.set(tr.userId, existing);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.breached !== b.breached) return a.breached ? 1 : -1;
      return b.equityInr - a.equityInr;
    });
  }, [rows, trades, startCap, tickPulse]);

  const avgHoldSec = useMemo(() => {
    if (trades.length === 0) return 0;
    const total = trades.reduce((acc, t) => acc + computeHoldSeconds(t.openedAt, t.closedAt, nowMs), 0);
    return Math.floor(total / trades.length);
  }, [trades, nowMs]);

  return (
    <div className="space-y-4 rounded-2xl border border-amber-500/30 bg-[#07090f] p-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0c111b] p-4">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-amber-400" />
          <span className="text-base font-black text-white">{battle?.title ?? battleId}</span>
          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">24x7 LIVE RANK</span>
          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
            {clock.isEnded ? 'RANK LOCKED' : clock.isLocking ? 'LOCKING ' + clock.lockRemainingSec + 's' : (battle?.status ?? 'LOBBY')}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-400">Avg Hold: <strong className="text-white">{formatDurationCompact(avgHoldSec)}</strong></span>
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-sm font-black text-emerald-300">
            <Clock className="h-4 w-4" />
            {clock.isLocking ? 'LOCK ' + clock.lockRemainingSec + 's' : clock.formatted}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0c111b] p-4 lg:col-span-2">
          <div className="text-xs font-bold uppercase text-slate-400">Live Floating Equity Standings</div>
          {liveStandings.map((r, idx) => {
            const retPct = startCap > 0 ? ((r.equityInr - startCap) / startCap) * 100 : 0;
            return (
              <div key={r.userId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
                <div className="font-bold text-white">
                  #{idx + 1} {r.displayName} ({r.userId})
                </div>
                <div className="font-mono text-slate-200">
                  ₹{r.equityInr.toFixed(0)} ·{' '}
                  <span className={retPct >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                    {retPct >= 0 ? '+' : ''}{retPct.toFixed(2)}%
                  </span>{' '}
                  · Strikes {r.slStrikes}/3 {r.breached ? '· BREACHED' : ''}
                </div>
              </div>
            );
          })}
          {liveStandings.length === 0 && <div className="text-xs text-slate-500">Waiting for participants...</div>}

          <div className="pt-2 text-xs font-bold uppercase text-slate-400">Live Trade Telemetry</div>
          <div className="space-y-1.5">
            {trades.map((tr) => {
              const margin = computePositionMarginInr({ ...tr, leverage: battle?.leverage ?? 100 });
              const hold = formatDurationCompact(computeHoldSeconds(tr.openedAt, tr.closedAt, nowMs));
              const hitTag = tr.closedReason?.includes('TP') ? 'TP HIT' : tr.closedReason?.includes('SL') ? 'SL HIT' : tr.status;
              return (
                <div key={tr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/40 px-3 py-1.5 text-[11px] text-slate-300">
                  <span>{tr.userId} · {tr.symbol} · {tr.side} · {hitTag}</span>
                  <span className="font-mono">Margin ₹{margin.toFixed(2)} · Hold {hold}</span>
                </div>
              );
            })}
            {trades.length === 0 && <div className="text-xs text-slate-500">No trades executed yet.</div>}
          </div>
        </div>

        <BattleChatPanel battleId={battleId} senderId="SPEC-01" senderName="Spectator" senderRole="SPECTATOR" />
      </div>
    </div>
  );
}