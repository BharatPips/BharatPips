'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Crown, Play, Pause, Plus, RefreshCw, Square, Trash2, Users, Eye } from 'lucide-react';
import { vipApi } from '@/lib/vip-battle/client';
import { computeBattleClock } from '@/lib/vip-battle/clock';
import { BattleRecord, clampLeverage, isRootAdmin, LEVERAGE_PRESETS } from '@/lib/vip-battle/types';

interface Props {
  userEmail?: string | null;
  userId?: string | null;
}

export function AdminCommandDeck({ userEmail, userId }: Props) {
  const allowed = useMemo(() => isRootAdmin(userEmail, userId), [userEmail, userId]);

  const [battles, setBattles] = useState<BattleRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [title, setTitle] = useState('BharatPips VIP Desk #01');
  const [tier, setTier] = useState('PRO');
  const [mode, setMode] = useState('SIMPLE');
  const [visibility, setVisibility] = useState<'BOTH' | 'APP' | 'ADMIN'>('BOTH');
  const [startingCapital, setStartingCapital] = useState(100000);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [leverage, setLeverage] = useState<number>(100);
  const [traderPass, setTraderPass] = useState('VIP-TRADE-01');
  const [spectatorPass, setSpectatorPass] = useState('VIP-WATCH-01');
  const [symbolsText, setSymbolsText] = useState('XAUUSD,BTCUSDT,ETHUSDT,EURUSD');

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const loadBattles = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    const res = await vipApi<{ battles?: BattleRecord[] } | BattleRecord[]>('/api/vip-battle/admin');
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Failed to load battles');
      return;
    }
    const list = Array.isArray(res.data) ? res.data : res.data?.battles ?? [];
    setBattles(list);
  }, [allowed]);

  useEffect(() => {
    void loadBattles();
  }, [loadBattles]);

  if (!allowed) return null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const lev = clampLeverage(leverage, 100);
    const res = await vipApi<{ battle?: BattleRecord }>('/api/vip-battle/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim() || 'BharatPips VIP Desk',
        tier,
        mode,
        visibility,
        starting_capital: Number(startingCapital) || 100000,
        duration_minutes: Math.max(1, Number(durationMinutes) || 60),
        leverage: lev,
        trader_pass: traderPass.trim() || 'VIP-TRADE-01',
        spectator_pass: spectatorPass.trim() || 'VIP-WATCH-01',
        allowed_symbols: symbolsText.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
      }),
    });
    if (!res.ok) {
      setError(res.error ?? 'Create desk failed');
      return;
    }
    setNotice('Battle desk created.');
    await loadBattles();
  }

  async function handleAction(battleId: string, action: string, extra?: Record<string, unknown>) {
    setError(null);
    setNotice(null);
    const res = await vipApi<{ battle?: BattleRecord }>('/api/vip-battle/admin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ battleId, action, ...(extra ?? {}) }),
    });
    if (!res.ok) {
      setError(res.error ?? 'Action failed');
      return;
    }
    setNotice('Action ' + action + ' applied to ' + battleId + '.');
    await loadBattles();
  }

  async function handleDelete(battleId: string) {
    setError(null);
    setNotice(null);
    const res = await vipApi('/api/vip-battle/admin', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ battleId }),
    });
    if (!res.ok) {
      setError(res.error ?? 'Delete failed');
      return;
    }
    setNotice('Deleted battle ' + battleId + ' and wiped its chat/trades.');
    await loadBattles();
  }

  return (
    <div className="space-y-5 rounded-2xl border border-amber-500/30 bg-[#0b0f18] p-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Crown className="h-5 w-5 text-amber-400" />
          <div>
            <h2 className="text-base font-black text-white">VIP Battle Admin Command</h2>
            <p className="text-xs text-slate-400">Locked root admin: bharatpipsofficial@gmail.com · BP001</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadBattles()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold hover:border-amber-400/50"
        >
          <RefreshCw className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      <form onSubmit={(e) => void handleCreate(e)} className="space-y-3 rounded-xl border border-slate-800 bg-[#0e1420] p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Battle Title" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <select value={tier} onChange={(e) => setTier(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
            <option value="BEGINNER">BEGINNER</option>
            <option value="PRO">PRO</option>
            <option value="ELITE">ELITE</option>
          </select>
          <select value={mode} onChange={(e) => setMode(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
            <option value="SIMPLE">SIMPLE (Timer End Winner)</option>
            <option value="PRO_DD">PRO_DD (Drawdown Guard)</option>
          </select>
          <select value={visibility} onChange={(e) => setVisibility(e.target.value as 'BOTH' | 'APP' | 'ADMIN')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
            <option value="BOTH">BOTH (App + Link)</option>
            <option value="APP">APP Only</option>
            <option value="ADMIN">ADMIN Draft</option>
          </select>
          <input type="number" value={startingCapital} onChange={(e) => setStartingCapital(Number(e.target.value))} placeholder="Starting Capital" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} placeholder="Duration (Minutes)" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-300">Battle Leverage (1x - 2000x, synced to Trader Cockpit)</div>
          <div className="flex flex-wrap items-center gap-2">
            {LEVERAGE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setLeverage(preset)}
                className={leverage === preset ? 'rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-950' : 'rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-bold text-slate-300'}
              >
                {preset}x
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={2000}
              value={leverage}
              onChange={(e) => setLeverage(clampLeverage(e.target.value, 100))}
              className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input value={traderPass} onChange={(e) => setTraderPass(e.target.value)} placeholder="Trader Passcode" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <input value={spectatorPass} onChange={(e) => setSpectatorPass(e.target.value)} placeholder="Spectator Passcode" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <input value={symbolsText} onChange={(e) => setSymbolsText(e.target.value)} placeholder="Symbols" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
        </div>

        <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400">
          <Plus className="h-4 w-4" /> Create Desk
        </button>
      </form>

      <div className="space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Active VIP Battle Desks ({battles.length})</div>
        {battles.map((b) => {
          const clock = computeBattleClock(b, nowMs);
          return (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0e1420] p-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{b.title}</span>
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">{b.status}</span>
                  <span className="font-mono text-xs text-emerald-300">{clock.isLocking ? 'LOCK ' + clock.lockRemainingSec + 's' : clock.formatted}</span>
                </div>
                <div className="text-xs text-slate-400">{b.id} · {b.leverage}x · {b.visibility}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => void handleAction(b.id, 'LIVE')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-300"><Play className="h-3.5 w-3.5" /> Start LIVE</button>
                <button type="button" onClick={() => void handleAction(b.id, b.status === 'PAUSED' ? 'RESUME' : 'PAUSED')} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200"><Pause className="h-3.5 w-3.5" /> {b.status === 'PAUSED' ? 'Resume' : 'Pause'}</button>
                <button type="button" onClick={() => void handleAction(b.id, 'EXTEND_5M', { addMinutes: 5 })} className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-amber-300">+5m</button>
                <button type="button" onClick={() => void handleAction(b.id, 'EXTEND_15M', { addMinutes: 15 })} className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-amber-300">+15m</button>
                <button type="button" onClick={() => void handleAction(b.id, 'ENDED')} className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-xs font-bold text-rose-300"><Square className="h-3.5 w-3.5" /> End</button>
                <a href={'/vip-battle/' + encodeURIComponent(b.id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-bold text-sky-300"><Users className="h-3.5 w-3.5" /> Trader</a>
                <a href={'/vip-battle/' + encodeURIComponent(b.id) + '/spectate'} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-bold text-amber-300"><Eye className="h-3.5 w-3.5" /> Spectate</a>
                <button type="button" onClick={() => void handleDelete(b.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-1.5 text-xs font-bold text-rose-300"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}