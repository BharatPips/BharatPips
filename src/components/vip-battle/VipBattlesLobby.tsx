'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Crown,
  RefreshCw,
  Eye,
  ArrowUpRight,
  Shield,
  Radio,
  Wallet,
  Gauge,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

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
  const [filter, setFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED'>('ALL');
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

  const liveCount = battles.filter((b) => String(b.status).toUpperCase() === 'LIVE').length;
  const visibleBattles = battles.filter((b) => {
    const st = String(b.status).toUpperCase();
    if (filter === 'LIVE') return st === 'LIVE';
    if (filter === 'SCHEDULED') return st !== 'LIVE';
    return true;
  });

  return (
    <div className="w-full space-y-5 font-sans text-slate-100">
      <div className="rounded-2xl border border-[#242d40] bg-gradient-to-br from-[#131b2c] via-[#0D1117] to-[#0B0F15] p-5 md:p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                <Crown className="h-3.5 w-3.5 text-amber-400" />
                <span>VIP Battles Arena</span>
                {liveCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {liveCount} Live
                  </span>
                )}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#242d40] bg-[#171e2e] px-3 py-1 text-[11px] font-medium text-slate-300">
                <Sparkles className="h-3 w-3 text-emerald-400" />
                INR Swap · Rules Locked
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white">
              Active & Scheduled Desks
            </h2>
            <p className="text-xs md:text-sm text-slate-400">
              Unified Admin Command, Trader Cockpit & Spectator Floor with live sync.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#242d40] bg-[#0B0F15] p-1 text-xs">
              {(['ALL', 'LIVE', 'SCHEDULED'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                    filter === tab
                      ? 'bg-[#00b386] text-[#051410]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void loadBattles()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-[#242d40] bg-[#171e2e] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#00b386]/50 hover:text-white disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </div>

      {loading && (
        <div className="grid grid-cols-1 gap-4">
          <div className="h-32 rounded-2xl border border-[#242d40] bg-[#0D1117] p-5 animate-pulse" />
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {!loading && !errorMsg && visibleBattles.length === 0 && (
        <div className="rounded-2xl border border-[#242d40] bg-[#0D1117] p-8 text-center space-y-2">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-[#242d40] bg-[#171e2e] text-amber-400">
            <Crown className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold text-slate-200">
            Is filter mein koi VIP Battle nahi mila
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {isAdmin
              ? 'Admin panel se naya VIP desk create karke visibility "BOTH" set karein.'
              : 'Jab admin desk ko "BOTH" par publish karega, woh yahan turant live dikhega.'}
          </p>
        </div>
      )}

      <div className={`grid gap-4 ${visibleBattles.length > 1 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {visibleBattles.map((b) => {
          const cap = Number(b.starting_capital_inr ?? b.starting_capital ?? 0);
          const isLive = String(b.status).toUpperCase() === 'LIVE';
          const vis = String(b.visibility ?? 'BOTH').toUpperCase();

          return (
            <div
              key={b.id}
              className="group rounded-2xl border border-[#242d40] bg-[#0D1117] p-5 transition hover:border-[#00b386]/50 hover:bg-[#101622] shadow-lg"
            >
              <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
                <div className="space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        isLive
                          ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-400'
                          : 'border border-amber-500/35 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      <Radio className="h-3 w-3" />
                      {String(b.status).toUpperCase()}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#242d40] bg-[#171e2e] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                      <Shield className="h-3 w-3 text-amber-400" />
                      {vis}
                    </span>
                  </div>

                  <h3 className="text-base md:text-lg font-bold text-white truncate">
                    {b.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#242d40] bg-[#171e2e]/80 px-3 py-1.5">
                      <Wallet className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-slate-400">Capital</span>
                      <span className="font-mono font-semibold text-slate-100 tabular-nums">
                        ₹{cap.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#242d40] bg-[#171e2e]/80 px-3 py-1.5">
                      <Gauge className="h-3.5 w-3.5 text-amber-400" />
                      <span className="text-slate-400">Leverage</span>
                      <span className="font-mono font-semibold text-slate-100 tabular-nums">
                        {b.leverage ?? 100}x
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#242d40] bg-[#171e2e]/80 px-3 py-1.5">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
                      <span className="text-slate-400">DD Cap</span>
                      <span className="font-mono font-semibold text-slate-100 tabular-nums">
                        3%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href={`/vip-battle/${b.id}?view=trader`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00b386] px-4 py-2.5 text-xs font-bold text-[#051410] transition hover:bg-emerald-400"
                  >
                    <span>Enter Trader</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={`/vip-battle/${b.id}?view=spectator`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#242d40] bg-[#171e2e] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Spectate</span>
                  </a>
                  <a
                    href={`/vip-battle/${b.id}?view=admin`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span>Admin</span>
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}