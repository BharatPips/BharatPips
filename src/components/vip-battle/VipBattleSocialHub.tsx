'use client';

import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { vipApi } from '@/lib/vip-battle/client';
import { BattleResultSummary } from '@/lib/vip-battle/types';

interface Props {
  userId?: string | null;
  currentUserId?: string | null;
  currentName?: string | null;
}

export function VipBattleSocialHub({ userId, currentUserId, currentName }: Props) {
  const effectiveUserId = currentUserId ?? userId ?? null;
  const [history, setHistory] = useState<BattleResultSummary[]>([]);

  useEffect(() => {
    if (!effectiveUserId) return;
    void (async () => {
      const res = await vipApi<{ history?: BattleResultSummary[] }>('/api/vip-battle/social?userId=' + encodeURIComponent(effectiveUserId));
      if (res.ok && Array.isArray(res.data?.history)) {
        setHistory(res.data.history);
      }
    })();
  }, [effectiveUserId]);

  return (
    <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0b0f18] p-4 text-slate-100">
      <div className="flex items-center justify-between gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
        <span className="inline-flex items-center gap-2"><Trophy className="h-4 w-4" /> Your VIP Battle Rank & Breach Archive</span>
        {currentName ? <span className="text-[11px] font-semibold text-slate-400">{currentName}</span> : null}
      </div>
      {history.length === 0 ? (
        <div className="text-xs text-slate-400">No settled battle records yet.</div>
      ) : (
        <div className="space-y-2">
          {history.map((h, i) => (
            <div key={h.battle_id + '-' + i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
              <div>
                <div className="font-bold text-white">{h.battle_title} ({h.battle_id})</div>
                <div className="text-slate-400">
                  {h.breached ? 'BREACHED (' + (h.breach_reason ?? '3 SL Strikes') + ') · Strikes ' + h.sl_strikes + '/3' : 'Rank #' + (h.final_rank ?? '-') + ' · Strikes ' + h.sl_strikes + '/3'}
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
  );
}