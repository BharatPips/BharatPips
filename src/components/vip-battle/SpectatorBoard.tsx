'use client';

import { computeBattleClock } from '@/lib/vip-battle/clock';
import { MAX_SL_STRIKES } from '@/lib/vip-battle/types';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Trophy, Swords, ShieldX, Clock, ArrowUp, ArrowDown } from 'lucide-react';

interface SpectateRow {
  userId: string;
  displayName: string;
  balanceInr: number;
  equityInr: number;
  breached: boolean;
  breachedAt?: string | null;
  rank: number;
  rankDelta?: number;
}

interface CurvePoint {
  ts: string;
  equityInr: number;
}

function MiniCurve({ points, stroke = '#fbbf24' }: { points: CurvePoint[]; stroke?: string }) {
  if (points.length < 2) {
    return <div className="text-[11px] text-slate-500">Waiting for equity snapshots...</div>;
  }
  const vals = points.map((p) => p.equityInr);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(1, max - min);
  const coords = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * 280;
      const y = 64 - ((p.equityInr - min) / span) * 52 - 6;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox="0 0 280 72" className="w-full h-20 overflow-visible">
      <polyline fill="none" stroke={stroke} strokeWidth="2.5" points={coords} />
    </svg>
  );
}

export function SpectatorBoard({ battleId }: { battleId: string }) {
  const [passcode, setPasscode] = useState('');
  const [viewerId, setViewerId] = useState('WATCHER-01');
  const [unlocked, setUnlocked] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [battle, setBattle] = useState<Record<string, unknown> | null>(null);
  const [leaderboard, setLeaderboard] = useState<SpectateRow[]>([]);
  const [metricsByUser, setMetricsByUser] = useState<Record<string, Record<string, unknown>>>({});
  const [curvesByUser, setCurvesByUser] = useState<Record<string, CurvePoint[]>>({});
  const [podium, setPodium] = useState<SpectateRow[]>([]);
  const [events, setEvents] = useState<Array<{ id: number; event_type: string; message: string }>>([]);
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [rivalryBanner, setRivalryBanner] = useState<string | null>(null);

  const [selectedUser, setSelectedUser] = useState<string>('');
  const [compareMode, setCompareMode] = useState(false);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const verifyPass = async () => {
    setAuthError(null);
    const res = await fetch('/api/vip-battle/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'JOIN',
        battleId,
        userId: viewerId,
        displayName: viewerId,
        passcode,
      }),
    });
    const data = await res.json();
    if (!data?.ok) {
      setAuthError(data?.error ?? 'Invalid Spectator Pass.');
      return;
    }
    if (data.role !== 'SPECTATOR') {
      setAuthError('Use the SPECTATOR PASS (not Trader Pass) for the Spectator Board.');
      return;
    }
    setUnlocked(true);
  };

  const fetchBoard = useCallback(async () => {
    const qs = new URLSearchParams({ battleId });
    if (compareMode && compareA && compareB) {
      qs.set('compareA', compareA);
      qs.set('compareB', compareB);
    }
    const res = await fetch(`/api/vip-battle/spectator?${qs.toString()}`, { cache: 'no-store' });
    const data = await res.json();
    if (data?.ok) {
      setBattle(data.battle);
      const rows: SpectateRow[] = data.leaderboard ?? [];
      setLeaderboard(rows);
      setMetricsByUser(data.metricsByUser ?? {});
      setCurvesByUser(data.curvesByUser ?? {});
      setPodium(data.podium ?? []);
      setEvents(data.events ?? []);
      setSpectatorCount(Number(data.spectatorCount ?? 0));
      setRivalryBanner(data.rivalryBanner ?? null);
      if (!selectedUser && rows[0]) setSelectedUser(rows[0].userId);
      if (!compareA && rows[0]) setCompareA(rows[0].userId);
      if (!compareB && rows[1]) setCompareB(rows[1].userId);
    }
  }, [battleId, compareMode, compareA, compareB, selectedUser]);

  // Throttled 1.8s spectator sync
  useEffect(() => {
    if (!unlocked) return;
    void fetchBoard();
    const timer = setInterval(() => void fetchBoard(), 1800);
    return () => clearInterval(timer);
  }, [unlocked, fetchBoard]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const startingCap = Math.max(1, Number(battle?.starting_capital_inr ?? 100000));
  const endsAtMs = battle?.ends_at ? Date.parse(String(battle.ends_at)) : 0;
  const fallbackSec = Number(battle?.remaining_seconds ?? battle?.duration_seconds ?? battle?.duration_sec ?? 0); const remSec = endsAtMs > 0 ? Math.max(0, Math.floor((endsAtMs - nowMs) / 1000)) : (battle?.status === 'LIVE' ? Math.max(0, fallbackSec) : 0);
  const isEnded = battle?.status === 'ENDED' || Boolean(battle?.settled_at) || (endsAtMs > 0 && remSec === 0);

  const clockText = `${String(Math.floor(remSec / 3600)).padStart(2, '0')}:${String(
    Math.floor((remSec % 3600) / 60)
  ).padStart(2, '0')}:${String(remSec % 60).padStart(2, '0')}`;

  const drillMetrics = useMemo(() => metricsByUser[selectedUser] ?? {}, [metricsByUser, selectedUser]);

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#06080e] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-amber-500/35 bg-[#0c111b] p-6 space-y-4">
          <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
            <Eye className="h-4 w-4" /> VIP SPECTATOR LIVE BOARD GATE
          </div>
          <input value={viewerId} onChange={(e) => setViewerId(e.target.value)} placeholder="Viewer Tag" className="w-full rounded-xl border border-slate-700 bg-[#131a29] px-3 py-2 text-sm" />
          <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} placeholder="Enter Spectator Pass" className="w-full rounded-xl border border-slate-700 bg-[#131a29] px-3 py-2 text-sm" />
          {authError && <div className="text-xs text-rose-400">{authError}</div>}
          <button type="button" onClick={() => void verifyPass()} className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-black text-slate-950">
            Enter Spectator Board
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06080e] text-slate-100 p-5 space-y-5">
      {/* Broadcast Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-[#0c111b] p-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-amber-400 font-bold">
            <Eye className="h-3.5 w-3.5" /> {spectatorCount} watching · {isEnded ? 'RANK LOCKED' : 'LIVE ARENA'}
          </div>
          <div className="text-xl font-black text-white">{String(battle?.title ?? battleId)}</div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#131a29] px-3 py-2 text-xs font-bold"
          >
            <Swords className="h-3.5 w-3.5 text-amber-400" /> {compareMode ? 'Hide Compare' : 'Compare 2'}
          </button>
          <div className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 border font-mono ${isEnded ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'}`}>
            <Clock className="h-4 w-4" />
            <span className="text-lg font-black">{isEnded ? '00:00:00' : clockText}</span>
          </div>
        </div>
      </div>

      {rivalryBanner && !isEnded && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-2.5 text-xs font-black text-amber-300 tracking-wide">
          {rivalryBanner}
        </div>
      )}

      {/* Podium Reveal on 00:00:00 */}
      {isEnded && podium.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {podium.map((p, i) => (
            <div key={p.userId} className="rounded-2xl border border-amber-400/50 bg-gradient-to-b from-amber-500/15 to-[#0c111b] p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-black text-amber-300 flex items-center gap-1"><Trophy className="h-4 w-4" /> #{i + 1} WINNER</div>
                <div className="text-base font-black text-white">{p.displayName} ({p.userId})</div>
              </div>
              <div className="font-mono text-lg font-black text-emerald-400">₹{p.equityInr.toLocaleString('en-IN')}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Live Rank Board (Breached strictly at bottom) */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0c111b] p-4 space-y-2">
          <div className="text-sm font-black text-white mb-2">Live Rank Board (Equity + Live P&amp;L)</div>
          {leaderboard.map((row) => {
            const pnlInr = row.equityInr - startingCap;
            const pnlPct = (pnlInr / startingCap) * 100;
            const delta = row.rankDelta ?? 0;
            return (
              <button
                key={row.userId}
                type="button"
                onClick={() => setSelectedUser(row.userId)}
                className={`w-full text-left flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-all duration-300 ${
                  row.breached
                    ? 'border-rose-500/50 bg-rose-950/35 opacity-85'
                    : selectedUser === row.userId
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-slate-800 bg-[#131a29] hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-black w-8 text-amber-300">#{row.rank}</span>
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      {row.displayName} <span className="text-xs text-slate-400 font-mono">{row.userId}</span>
                      {row.breached && (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-black text-rose-300">
                          <ShieldX className="h-3 w-3" /> OUT · BREACHED
                        </span>
                      )}
                    </div>
                    {!row.breached && delta !== 0 && (
                      <span className={`inline-flex items-center text-[11px] font-mono ${delta > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {delta > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />} {Math.abs(delta)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-sm font-black text-white">₹{row.equityInr.toLocaleString('en-IN')}</div>
                  <div className={`text-xs ${pnlInr >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {pnlInr >= 0 ? '+' : ''}₹{pnlInr.toLocaleString('en-IN')} ({pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%)
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Drill-Down Equity Curve + Feed */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0c111b] p-4 space-y-2">
            <div className="text-sm font-black text-amber-300">Drill-Down: {selectedUser || '-'}</div>
            <MiniCurve points={curvesByUser[selectedUser] ?? []} />
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="rounded-lg bg-[#131a29] p-2">Open: {String(drillMetrics.openTradesCount ?? 0)}</div>
              <div className="rounded-lg bg-[#131a29] p-2">Closed: {String(drillMetrics.closedTradesCount ?? 0)}</div>
              <div className="rounded-lg bg-[#131a29] p-2">W/L: {String(drillMetrics.wins ?? 0)}/{String(drillMetrics.losses ?? 0)}</div>
              <div className="rounded-lg bg-[#131a29] p-2">Best: ₹{String(drillMetrics.bestTradeInr ?? 0)}</div>
            </div>
          </div>

          {compareMode && (
            <div className="rounded-2xl border border-amber-500/30 bg-[#0c111b] p-4 space-y-2 text-xs">
              <div className="font-black text-amber-300">Side-by-Side Compare</div>
              <div className="grid grid-cols-2 gap-2">
                <select value={compareA} onChange={(e) => setCompareA(e.target.value)} className="rounded bg-[#131a29] p-1.5">
                  {leaderboard.map((r) => <option key={r.userId} value={r.userId}>{r.userId}</option>)}
                </select>
                <select value={compareB} onChange={(e) => setCompareB(e.target.value)} className="rounded bg-[#131a29] p-1.5">
                  {leaderboard.map((r) => <option key={r.userId} value={r.userId}>{r.userId}</option>)}
                </select>
              </div>
              <MiniCurve points={curvesByUser[compareA] ?? []} stroke="#34d399" />
              <MiniCurve points={curvesByUser[compareB] ?? []} stroke="#f43f5e" />
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-[#0c111b] p-4 space-y-2 text-xs">
            <div className="font-black text-white">Live Action Feed</div>
            {events.map((ev) => (
              <div key={ev.id} className="rounded-lg bg-[#131a29] px-3 py-2 text-slate-300">
                <span className="text-amber-300 font-bold mr-1.5">[{ev.event_type}]</span>{ev.message}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
const BATTLE_UI_MAX_STRIKES = MAX_SL_STRIKES;
void computeBattleClock;
void BATTLE_UI_MAX_STRIKES;
