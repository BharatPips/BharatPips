'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, RefreshCw, Trophy, Users } from 'lucide-react';
import { vipApi } from '@/lib/vip-battle/client';
import { computeBattleClock } from '@/lib/vip-battle/clock';
import { BattleRecord, BattleResultSummary } from '@/lib/vip-battle/types';

interface Props {
  userId?: string | null;
  currentUserId?: string | null;
  currentName?: string | null;
}

export function VipBattleSocialHub({ userId, currentUserId, currentName }: Props) {
  const effectiveUserId = currentUserId ?? userId ?? null;
  const [battles, setBattles] = useState<BattleRecord[]>([]);
  const [history, setHistory] = useState<BattleResultSummary[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(false);

  const loadHub = useCallback(async () => {
    setLoading(true);
    const bRes = await vipApi<{ battles?: BattleRecord[] }>('/api/vip-battle/admin?scope=public');
    if (bRes.ok && Array.isArray(bRes.data?.battles)) {
      setBattles(bRes.data.battles);
    }
    if (effectiveUserId) {
      const hRes = await vipApi<{ history?: BattleResultSummary[] }>(
        '/api/vip-battle/social?userId=' + encodeURIComponent(effectiveUserId)
      );
      if (hRes.ok && Array.isArray(hRes.data?.history)) {
        setHistory(hRes.data.history);
      }
    }
    setLoading(false);
  }, [effectiveUserId]);

  useEffect(() => {
    void loadHub();
    const poll = window.setInterval(() => void loadHub(), 3000);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [loadHub]);

  return (
    <div className="space-y-4 text-slate-100">
      <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-[#0b0f18] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-emerald-300">
              Published VIP Battles ({battles.length})
            </div>
            <div className="text-[11px] text-slate-400">
              Admin se publish/LIVE hote hi yahan show hoga
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadHub()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold hover:border-emerald-400/50"
          >
            <RefreshCw className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} /> Refresh
          </button>
        </div>

        {battles.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-3 text-xs text-slate-400">
            Abhi koi published VIP battle active nahi hai.
          </div>
        ) : (
          <div className="space-y-2">
            {battles.map((b) => {
              const clock = computeBattleClock(b, nowMs);
              return (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0e1420] p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{b.title}</span>
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                        {b.status}
                      </span>
                      <span className="font-mono text-xs text-amber-300">
                        {clock.isLocking ? 'LOCK ' + clock.lockRemainingSec + 's' : clock.formatted}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {b.id} · Leverage {b.leverage}x · {b.tier}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={'/vip-battle/' + encodeURIComponent(b.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black text-slate-950"
                    >
                      <Users className="h-3.5 w-3.5" /> Join Trader
                    </a>
                    <a
                      href={'/vip-battle/' + encodeURIComponent(b.id) + '/spectate'}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300"
                    >
                      <Eye className="h-3.5 w-3.5" /> Spectate
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0b0f18] p-4">
        <div className="flex items-center justify-between gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
          <span className="inline-flex items-center gap-2">
            <Trophy className="h-4 w-4" /> Your VIP Battle Rank & Breach Archive
          </span>
          {currentName ? <span className="text-[11px] font-semibold text-slate-400">{currentName}</span> : null}
        </div>
        {history.length === 0 ? (
          <div className="text-xs text-slate-400">No settled battle records yet.</div>
        ) : (
          <div className="space-y-2">
            {history.map((h, i) => (
              <div
                key={h.battle_id + '-' + i}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-bold text-white">
                    {h.battle_title} ({h.battle_id})
                  </div>
                  <div className="text-slate-400">
                    {h.breached
                      ? 'BREACHED (' + (h.breach_reason ?? '3 SL Strikes') + ') · Strikes ' + h.sl_strikes + '/3'
                      : 'Rank #' + (h.final_rank ?? '-') + ' · Strikes ' + h.sl_strikes + '/3'}
                  </div>
                </div>
                <div className={h.final_pnl_inr >= 0 ? 'font-mono font-bold text-emerald-300' : 'font-mono font-bold text-rose-300'}>
                  ₹{Number(h.final_pnl_inr).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}