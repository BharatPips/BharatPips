'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Crown, Lock, Play, Pause, Snowflake, Square, Trash2, Plus, Save } from 'lucide-react';
import { isRootAdmin, ROOT_ADMIN_EMAIL, ROOT_ADMIN_USER_ID } from '@/lib/vip-battle/auth';

interface VipBattleRow {
  id: string;
  title: string;
  tier: 'BEGINNER' | 'PRO' | 'ELITE';
  mode: 'SIMPLE' | 'MULTI_ROUND';
  total_rounds: number;
  current_round: number;
  status: 'LOBBY' | 'LIVE' | 'PAUSED' | 'ROUND_FREEZE' | 'ENDED';
  visibility: 'APP' | 'ADMIN' | 'BOTH';
  kyc_required: boolean;
  starting_capital_inr: number;
  leverage: number;
  duration_sec: number;
  trader_pass: string;
  spectator_pass: string;
  rules: Record<string, unknown>;
}

interface EventRow {
  id: number;
  battle_id: string;
  event_type: string;
  message: string;
  created_at: string;
}

export function AdminCommandDeck({
  userEmail,
  userId,
}: {
  userEmail?: string | null;
  userId?: string | null;
}) {
  const authorized = isRootAdmin({ email: userEmail, userId });

  const [battles, setBattles] = useState<VipBattleRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Create form
  const [title, setTitle] = useState('BharatPips VIP Desk #01');
  const [tier, setTier] = useState<'BEGINNER' | 'PRO' | 'ELITE'>('PRO');
  const [mode, setMode] = useState<'SIMPLE' | 'MULTI_ROUND'>('SIMPLE');
  const [totalRounds, setTotalRounds] = useState(3);
  const [visibility, setVisibility] = useState<'APP' | 'ADMIN' | 'BOTH'>('BOTH');
  const [kycRequired, setKycRequired] = useState(true);
  const [capital, setCapital] = useState(100000);
  const [leverage, setLeverage] = useState(100);
  const [durationMin, setDurationMin] = useState(60);
  const [traderPass, setTraderPass] = useState('VIP-TRADE-01');
  const [spectatorPass, setSpectatorPass] = useState('VIP-WATCH-01');
  const [rules, setRules] = useState({
    dailyDrawdownEnabled: true,
    dailyDrawdownPct: 3,
    maxDrawdownEnabled: true,
    maxDrawdownPct: 6,
    noHedging: true,
    maxLotSizeEnabled: false,
    maxLotSize: 2,
    maxOpenTradesEnabled: false,
    maxOpenTrades: 5,
    requireSl: true,
    slGraceSec: 180,
  });

  const headers = {
    'Content-Type': 'application/json',
    'x-user-email': userEmail ?? ROOT_ADMIN_EMAIL,
    'x-user-id': userId ?? ROOT_ADMIN_USER_ID,
  };

  const loadAll = useCallback(async () => {
    if (!authorized) return;
    const res = await fetch('/api/vip-battle/admin', { headers, cache: 'no-store' });
    const data = await res.json();
    if (data?.ok) {
      setBattles(data.battles ?? []);
      setEvents(data.events ?? []);
      if (data.battles?.length && !selectedId) {
        setSelectedId(data.battles[0].id);
      }
    }
  }, [authorized, selectedId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!authorized) {
    return (
      <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-xs text-rose-200 flex items-center gap-2">
        <Lock className="h-4 w-4 shrink-0" />
        <span>Admin access locked to {ROOT_ADMIN_EMAIL} ({ROOT_ADMIN_USER_ID}).</span>
      </div>
    );
  }

  const selected = battles.find((b) => b.id === selectedId) ?? null;

  const callAdmin = async (body: Record<string, unknown>) => {
    setStatusMsg(null);
    const res = await fetch('/api/vip-battle/admin', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!data?.ok) {
      setStatusMsg(data?.error ?? 'Action failed');
      return;
    }
    setStatusMsg('Saved.');
    await loadAll();
    if (data.battle?.id) setSelectedId(data.battle.id);
  };

  return (
    <div className="space-y-5 text-slate-100">
      <div className="rounded-2xl border border-[#242d40] bg-[#0D1117] p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Crown className="h-5 w-5 text-amber-400" />
          <div>
            <h2 className="text-base font-bold text-white">VIP Battle Admin Command</h2>
            <p className="text-xs text-slate-400">Locked root admin: {ROOT_ADMIN_EMAIL} · {ROOT_ADMIN_USER_ID}</p>
          </div>
        </div>
        {statusMsg && <span className="text-xs font-semibold text-emerald-400">{statusMsg}</span>}
      </div>

      {/* Create Desk + Rules */}
      <div className="rounded-2xl border border-[#242d40] bg-[#0D1117] p-5 space-y-4">
        <div className="text-sm font-bold text-white">Create VIP Battle Desk</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Desk Title" className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2" />
          <select value={tier} onChange={(e) => setTier(e.target.value as 'BEGINNER' | 'PRO' | 'ELITE')} className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2">
            <option value="BEGINNER">BEGINNER</option>
            <option value="PRO">PRO</option>
            <option value="ELITE">ELITE</option>
          </select>
          <select value={mode} onChange={(e) => setMode(e.target.value as 'SIMPLE' | 'MULTI_ROUND')} className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2">
            <option value="SIMPLE">SIMPLE (Timer End Winner)</option>
            <option value="MULTI_ROUND">MULTI_ROUND (Elimination + Grace)</option>
          </select>
          {mode === 'MULTI_ROUND' && (
            <input type="number" value={totalRounds} onChange={(e) => setTotalRounds(Number(e.target.value))} placeholder="Rounds" className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2" />
          )}
          <select value={visibility} onChange={(e) => setVisibility(e.target.value as 'APP' | 'ADMIN' | 'BOTH')} className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2">
            <option value="BOTH">BOTH</option>
            <option value="APP">APP</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <label className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2 flex items-center justify-between">
            <span>KYC Required</span>
            <input type="checkbox" checked={kycRequired} onChange={(e) => setKycRequired(e.target.checked)} />
          </label>
          <input type="number" value={capital} onChange={(e) => setCapital(Number(e.target.value))} placeholder="Starting Capital INR" className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2" />
          <input type="number" value={leverage} onChange={(e) => setLeverage(Number(e.target.value))} placeholder="Leverage" className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2" />
          <input type="number" value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))} placeholder="Duration (min)" className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2" />
          <input value={traderPass} onChange={(e) => setTraderPass(e.target.value)} placeholder="Trader Pass" className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2" />
          <input value={spectatorPass} onChange={(e) => setSpectatorPass(e.target.value)} placeholder="Spectator Pass" className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
          <label className="rounded-xl border border-[#242d40] bg-[#171e2e] p-2.5 flex items-center justify-between">
            <span>Daily DD %</span>
            <input type="number" value={rules.dailyDrawdownPct} onChange={(e) => setRules({ ...rules, dailyDrawdownPct: Number(e.target.value) })} className="w-16 rounded bg-[#0B0F15] px-2 py-1 font-mono" />
          </label>
          <label className="rounded-xl border border-[#242d40] bg-[#171e2e] p-2.5 flex items-center justify-between">
            <span>Max DD %</span>
            <input type="number" value={rules.maxDrawdownPct} onChange={(e) => setRules({ ...rules, maxDrawdownPct: Number(e.target.value) })} className="w-16 rounded bg-[#0B0F15] px-2 py-1 font-mono" />
          </label>
          <label className="rounded-xl border border-[#242d40] bg-[#171e2e] p-2.5 flex items-center justify-between">
            <span>No Hedging</span>
            <input type="checkbox" checked={rules.noHedging} onChange={(e) => setRules({ ...rules, noHedging: e.target.checked })} />
          </label>
          <label className="rounded-xl border border-[#242d40] bg-[#171e2e] p-2.5 flex items-center justify-between">
            <span>SL Grace (s)</span>
            <input type="number" value={rules.slGraceSec} onChange={(e) => setRules({ ...rules, slGraceSec: Number(e.target.value) })} className="w-16 rounded bg-[#0B0F15] px-2 py-1 font-mono" />
          </label>
        </div>

        <button
          type="button"
          onClick={() =>
            void callAdmin({
              action: 'CREATE',
              title,
              tier,
              mode,
              totalRounds,
              visibility,
              kycRequired,
              startingCapitalInr: capital,
              leverage,
              durationSec: durationMin * 60,
              traderPass,
              spectatorPass,
              rules,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00b386] px-4 py-2 text-xs font-bold text-[#051410]"
        >
          <Plus className="h-3.5 w-3.5" /> Create Desk
        </button>
      </div>

      {/* Existing Desks Lifecycle */}
      {selected && (
        <div className="rounded-2xl border border-[#242d40] bg-[#0D1117] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3 py-2 text-xs font-bold">
              {battles.map((b) => (
                <option key={b.id} value={b.id}>{b.title} ({b.status})</option>
              ))}
            </select>
            <div className="text-xs font-mono text-slate-300">
              Trader: <span className="text-emerald-400">{selected.trader_pass}</span> · Spectator: <span className="text-amber-300">{selected.spectator_pass}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <button type="button" onClick={() => void callAdmin({ action: 'LIFECYCLE', battleId: selected.id, status: 'LIVE' })} className="inline-flex items-center gap-1 rounded-xl bg-[#00b386] px-3.5 py-2 font-bold text-[#051410]"><Play className="h-3.5 w-3.5" /> Start</button>
            <button type="button" onClick={() => void callAdmin({ action: 'LIFECYCLE', battleId: selected.id, status: 'PAUSED' })} className="inline-flex items-center gap-1 rounded-xl border border-[#242d40] bg-[#171e2e] px-3.5 py-2"><Pause className="h-3.5 w-3.5" /> Pause</button>
            {selected.mode === 'MULTI_ROUND' && (
              <button type="button" onClick={() => void callAdmin({ action: 'LIFECYCLE', battleId: selected.id, status: 'ROUND_FREEZE', graceSec: 120 })} className="inline-flex items-center gap-1 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-sky-300"><Snowflake className="h-3.5 w-3.5" /> Round Grace</button>
            )}
            <button type="button" onClick={() => void callAdmin({ action: 'LIFECYCLE', battleId: selected.id, status: 'ENDED' })} className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-amber-300"><Square className="h-3.5 w-3.5" /> End & Lock</button>
            {selected.status === 'LOBBY' && (
              <button type="button" onClick={() => void callAdmin({ action: 'UPDATE_RULES', battleId: selected.id, rules })} className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-emerald-300"><Save className="h-3.5 w-3.5" /> Save Rules</button>
            )}
            <button type="button" onClick={() => void callAdmin({ action: 'CLOSE', battleId: selected.id })} className="rounded-xl border border-[#242d40] bg-[#171e2e] px-3.5 py-2">Close & Hide</button>
            <button type="button" onClick={() => void callAdmin({ action: 'DELETE', battleId: selected.id })} className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-rose-300"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
          </div>
        </div>
      )}

      {/* Audit Log */}
      <div className="rounded-2xl border border-[#242d40] bg-[#0D1117] p-5 space-y-2 text-xs">
        <div className="font-bold text-white">Audit Log</div>
        {events.map((ev) => (
          <div key={ev.id} className="rounded-lg border border-[#242d40]/60 bg-[#171e2e]/60 px-3 py-2 flex justify-between gap-2">
            <span><strong className="text-amber-300 mr-2">[{ev.event_type}]</strong>{ev.message}</span>
            <span className="font-mono text-[10px] text-slate-400">{ev.battle_id}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
// BP_ADMIN_DECK_ENHANCED
function AdminBattleActions({ battleId, onRefresh }: { battleId: string; onRefresh?: () => void }) {
  const [busy, setBusy] = React.useState(false);

  const patchStatus = async (status: 'LIVE' | 'PAUSED' | 'ROUND_FREEZE' | 'ENDED') => {
    setBusy(true);
    try {
      const endsAt = status === 'LIVE' ? new Date(Date.now() + 60 * 60 * 1000).toISOString() : undefined;
      await fetch('/api/vip-battle/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          battleId,
          status,
          endsAt,
          actorEmail: 'bharatpipsofficial@gmail.com',
          actorUserId: 'BP001',
        }),
      });
      onRefresh?.();
    } finally {
      setBusy(false);
    }
  };

  const runRoundCut = async () => {
    setBusy(true);
    try {
      await fetch('/api/vip-battle/tick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ battleId, action: 'ROUND_CUT', keepTopN: 3 }),
      });
      onRefresh?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-2 text-xs">
      <button disabled={busy} type="button" onClick={() => void patchStatus('LIVE')} className="rounded bg-emerald-500 px-2.5 py-1 font-bold text-slate-950">Start LIVE</button>
      <button disabled={busy} type="button" onClick={() => void patchStatus('PAUSED')} className="rounded bg-slate-700 px-2.5 py-1 font-bold text-white">Pause</button>
      <button disabled={busy} type="button" onClick={() => void runRoundCut()} className="rounded bg-amber-400 px-2.5 py-1 font-bold text-slate-950">Round Cut</button>
      <button disabled={busy} type="button" onClick={() => void patchStatus('ENDED')} className="rounded bg-rose-600 px-2.5 py-1 font-bold text-white">End</button>
      <a href={`/vip-battle/${battleId}`} className="rounded border border-emerald-400/50 bg-emerald-500/10 px-2.5 py-1 font-bold text-emerald-300">Join Trader</a>
      <a href={`/vip-battle/${battleId}/spectate`} className="rounded border border-amber-400/50 bg-amber-500/10 px-2.5 py-1 font-bold text-amber-300">Join Spectator</a>
    </div>
  );
}