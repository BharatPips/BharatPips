'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

interface BattleListItem {
  id: string;
  title: string;
  status: string;
  visibility: string;
  leverage?: number | null;
  starting_capital_inr?: number | null;
  starting_capital?: number | null;
}

export function VipBattlesLobby({ isAdmin = false }: { isAdmin?: boolean }) {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return null;
    return createClient(url, key);
  }, []);

  const [battles, setBattles] = useState<BattleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBattles = useCallback(async () => {
    if (!supabase) {
      setErrorMsg('Supabase env keys missing in deployment environment.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from('vip_battles')
      .select('id, title, status, visibility, leverage, starting_capital_inr, starting_capital');

    if (error) {
      setErrorMsg(error.message);
      setBattles([]);
    } else {
      setBattles((data ?? []) as BattleListItem[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadBattles();
  }, [loadBattles]);

  return (
    <div className="min-h-[360px] w-full p-6 space-y-4 font-mono text-xs text-[#E6E8EC]">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
        <div>
          <div className="text-[10px] uppercase tracking-[0.14em] text-[#C8A96A]">VIP Battles</div>
          <h2 className="text-base font-semibold mt-0.5">Active & Scheduled Desks</h2>
        </div>
        <button
          type="button"
          onClick={() => void loadBattles()}
          className="px-3 py-1.5 border border-white/[0.14] bg-[#111317] hover:border-[#C8A96A]"
        >
          Refresh
        </button>
      </div>

      {loading && <div className="text-white/65">Loading VIP battles…</div>}

      {errorMsg && (
        <div className="p-3 border border-[#EF4444]/50 bg-[#EF4444]/10 text-[#FCA5A5]">
          {errorMsg}
        </div>
      )}

      {!loading && !errorMsg && battles.length === 0 && (
        <div className="p-4 border border-white/[0.08] bg-[#111317] text-white/65 space-y-2">
          <div>Abhi koi VIP Battle row database mein nahi hai.</div>
          <div className="text-[11px] text-white/45">
            {isAdmin
              ? 'Admin panel se battle create karke visibility "BOTH" set karein.'
              : 'Jab admin battle ko "BOTH" par publish karega, yahan live dikhega.'}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        {battles.map((b) => {
          const cap = Number(b.starting_capital_inr ?? b.starting_capital ?? 0);
          return (
            <div
              key={b.id}
              className="bg-[#111317] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="font-semibold text-sm">{b.title}</div>
                <div className="text-white/60 tabular-nums">
                  {String(b.status).toUpperCase()} · {b.leverage ?? 100}x · ₹{cap.toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-[#C8A96A] uppercase">{b.visibility}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`/vip-battle/${b.id}?view=trader`}
                  className="px-3 py-1.5 bg-[#10B981] text-[#0A0B0D] font-semibold text-center"
                >
                  Enter Trader
                </a>
                <a
                  href={`/vip-battle/${b.id}?view=spectator`}
                  className="px-3 py-1.5 border border-white/[0.15] text-center"
                >
                  Spectate
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}