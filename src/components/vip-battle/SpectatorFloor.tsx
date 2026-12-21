'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface SpectatorTraderRow {
  user_id: string;
  battle_code: string;
  display_name: string;
  is_late_join: boolean;
  is_breached: boolean;
  starting_capital_inr: number;
  live_capital_inr: number;
  floating_pnl_inr: number;
  overall_pnl_inr: number;
  growth_pct: number;
  margin_used_inr: number;
  leverage_used: number;
  dd_proximity_pct: number;
  peak_capital_inr: number;
  floor_capital_inr: number;
  total_trades: number;
  winning_trades: number;
  avg_holding_seconds: number;
  highest_profit_inr: number;
  highest_loss_inr: number;
  joined_at: string;
}

interface SpectatorFloorProps {
  title: string;
  status: 'waiting' | 'live' | 'paused' | 'frozen' | 'ended';
  remainingSeconds: number;
  leverage: number;
  swapEnabled: boolean;
  rows: SpectatorTraderRow[];
}

function formatHm(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function formatHolding(sec: number): string {
  if (!sec || sec <= 0) return '0s';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function SpectatorFloor({
  title,
  status,
  remainingSeconds,
  leverage,
  swapEnabled,
  rows,
}: SpectatorFloorProps) {
  const [projectorMode, setProjectorMode] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<[string, string]>(['', '']);
  const [showCompareDrawer, setShowCompareDrawer] = useState(false);
  const [deltaMap, setDeltaMap] = useState<Record<string, 'up' | 'down' | 'same'>>({});
  const prevRanksRef = useRef<Record<string, number>>({});

  const rankedRows = useMemo(() => {
    const sorted = [...rows].sort((a, b) => {
      if (a.is_breached !== b.is_breached) return a.is_breached ? 1 : -1;
      if (b.live_capital_inr !== a.live_capital_inr) return b.live_capital_inr - a.live_capital_inr;
      if (b.growth_pct !== a.growth_pct) return b.growth_pct - a.growth_pct;
      return a.joined_at.localeCompare(b.joined_at);
    });
    return sorted.map((row, idx) => ({ ...row, rank: idx + 1 }));
  }, [rows]);

  useEffect(() => {
    let rafId = 0;
    rafId = requestAnimationFrame(() => {
      const nextDeltas: Record<string, 'up' | 'down' | 'same'> = {};
      const nextRanks: Record<string, number> = {};
      for (const r of rankedRows) {
        nextRanks[r.user_id] = r.rank;
        const prev = prevRanksRef.current[r.user_id];
        if (prev === undefined || prev === r.rank) nextDeltas[r.user_id] = 'same';
        else nextDeltas[r.user_id] = r.rank < prev ? 'up' : 'down';
      }
      prevRanksRef.current = nextRanks;
      setDeltaMap(nextDeltas);
    });
    return () => cancelAnimationFrame(rafId);
  }, [rankedRows]);

  const selectedTrader = useMemo(
    () => rankedRows.find((r) => r.user_id === selectedUserId) ?? null,
    [rankedRows, selectedUserId]
  );

  const compareA = rankedRows.find((r) => r.user_id === compareIds[0]) ?? rankedRows[0] ?? null;
  const compareB = rankedRows.find((r) => r.user_id === compareIds[1]) ?? rankedRows[1] ?? null;

  function toggleCompare(userId: string) {
    setCompareIds(([a, b]) => {
      if (a === userId || b === userId) return [a, b];
      return [b || userId, userId];
    });
  }

  return (
    <section
      className={`bg-[#0A0B0D] text-[#E6E8EC] border border-white/[0.08] p-4 space-y-4 ${
        projectorMode ? 'text-base' : 'text-xs'
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3 font-mono tabular-nums">
        <div className="flex items-center gap-3">
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#C8A96A]">VIP Floor</span>
          <h1 className={projectorMode ? 'text-2xl font-semibold' : 'text-base font-semibold'}>{title}</h1>
          <span className="uppercase px-2 py-0.5 border border-white/[0.14] bg-[#111317]">{status}</span>
          <span>{formatHm(remainingSeconds)}</span>
          <span className="text-white/60">{leverage}x</span>
          {swapEnabled && (
            <span className="px-1.5 py-0.5 text-[10px] border border-[#C8A96A]/40 text-[#C8A96A]">
              INR Swap Active
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCompareDrawer((v) => !v)}
            className="px-3 py-1.5 border border-white/[0.14] bg-[#111317] hover:border-[#C8A96A]"
          >
            Compare Drawer
          </button>
          <button
            type="button"
            onClick={() => setProjectorMode((v) => !v)}
            className={`px-3 py-1.5 border ${
              projectorMode
                ? 'border-[#C8A96A] bg-[#C8A96A] text-[#0A0B0D] font-semibold'
                : 'border-white/[0.14] bg-[#111317]'
            }`}
          >
            {projectorMode ? 'Exit Projector' : 'Projector Mode'}
          </button>
        </div>
      </div>

      {/* Live Capital Leaderboard */}
      <div className="bg-[#111317] border border-white/[0.06] overflow-x-auto">
        <table className="w-full font-mono tabular-nums border-collapse">
          <thead>
            <tr className="border-b border-white/[0.08] text-white/50 text-[11px] uppercase">
              <th className="text-left p-2.5">Rank</th>
              <th className="text-left p-2.5">ID / Name</th>
              <th className="text-right p-2.5">Live Capital</th>
              <th className="text-right p-2.5">Growth</th>
              <th className="text-right p-2.5">Trades (W)</th>
              <th className="text-right p-2.5">Compare</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {rankedRows.map((row) => {
              const delta = deltaMap[row.user_id] ?? 'same';
              return (
                <tr
                  key={row.user_id}
                  onClick={() => setSelectedUserId(row.user_id)}
                  className={`cursor-pointer transition-colors ${
                    row.is_breached ? 'bg-[#EF4444]/10 text-white/60' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <td className="p-2.5 font-semibold">
                    #{row.rank}{' '}
                    {delta === 'up' && <span className="text-[#10B981]">▲</span>}
                    {delta === 'down' && <span className="text-[#EF4444]">▼</span>}
                  </td>
                  <td className="p-2.5">
                    <span className="text-[#C8A96A] font-semibold mr-2">{row.battle_code}</span>
                    <span>{row.display_name}</span>
                    {row.is_late_join && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 border border-white/[0.15] text-white/70">
                        LATE
                      </span>
                    )}
                    {row.is_breached && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 border border-[#EF4444] text-[#EF4444]">
                        BREACHED
                      </span>
                    )}
                  </td>
                  <td className="p-2.5 text-right font-semibold">
                    ₹{row.live_capital_inr.toLocaleString('en-IN')}
                  </td>
                  <td
                    className={`p-2.5 text-right ${
                      row.growth_pct >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                    }`}
                  >
                    {row.growth_pct.toFixed(2)}%
                  </td>
                  <td className="p-2.5 text-right">
                    {row.total_trades} ({row.winning_trades})
                  </td>
                  <td className="p-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => toggleCompare(row.user_id)}
                      className="px-2 py-0.5 border border-white/[0.14] text-[10px] hover:border-[#C8A96A]"
                    >
                      Pick
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Risk & Heat Matrix */}
      <div className="bg-[#111317] border border-white/[0.06] p-3">
        <div className="text-[10px] uppercase tracking-[0.12em] text-white/55 mb-2">
          Risk & Heat Matrix
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 font-mono tabular-nums">
          {rankedRows.map((row) => {
            const heatColor = row.is_breached
              ? 'border-[#EF4444] bg-[#EF4444]/15'
              : row.dd_proximity_pct >= 75
                ? 'border-[#F59E0B]/70 bg-[#F59E0B]/10'
                : 'border-white/[0.08] bg-[#0A0B0D]';
            return (
              <div
                key={`heat-${row.user_id}`}
                onClick={() => setSelectedUserId(row.user_id)}
                className={`border p-2 cursor-pointer ${heatColor}`}
              >
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#C8A96A] font-semibold">{row.battle_code}</span>
                  <span>{row.leverage_used}x</span>
                </div>
                <div className="text-[10px] text-white/60 mt-1">DD {row.dd_proximity_pct.toFixed(0)}%</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side Comparison Drawer */}
      {showCompareDrawer && compareA && compareB && (
        <div className="bg-[#171A21] border border-[#C8A96A]/40 p-3 font-mono tabular-nums">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs uppercase tracking-[0.12em] text-[#C8A96A]">
              Comparison: {compareA.battle_code} vs {compareB.battle_code}
            </span>
            <button type="button" onClick={() => setShowCompareDrawer(false)} className="text-white/60">
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[compareA, compareB].map((p) => (
              <div key={`cmp-${p.user_id}`} className="bg-[#0A0B0D] border border-white/[0.06] p-2.5 space-y-1">
                <div className="font-semibold text-[#C8A96A]">
                  #{p.rank} {p.battle_code} — {p.display_name}
                </div>
                <div>Live Capital: ₹{p.live_capital_inr.toLocaleString('en-IN')}</div>
                <div>Growth: {p.growth_pct.toFixed(2)}%</div>
                <div>
                  Win Rate:{' '}
                  {p.total_trades > 0 ? ((p.winning_trades / p.total_trades) * 100).toFixed(1) : '0.0'}%
                </div>
                <div>Trades: {p.total_trades}</div>
                <div>Floor Capital: ₹{p.floor_capital_inr.toLocaleString('en-IN')}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tap-to-Open Trader Popup */}
      {selectedTrader && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setSelectedUserId(null)}
        >
          <div
            className="w-full max-w-lg bg-[#111317] border border-[#C8A96A]/50 p-4 font-mono tabular-nums space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
              <div>
                <span className="text-[#C8A96A] font-semibold mr-2">{selectedTrader.battle_code}</span>
                <span className="font-semibold">{selectedTrader.display_name}</span>
                <span className="ml-2 text-white/55">Rank #{selectedTrader.rank}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="px-2 py-0.5 border border-white/[0.15]"
              >
                ESC / Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-[#0A0B0D] p-2.5 border border-white/[0.06]">
                <div className="text-white/50 text-[10px]">Balance / Live Capital</div>
                <div className="mt-0.5 font-semibold">
                  ₹{selectedTrader.starting_capital_inr.toLocaleString('en-IN')} / ₹
                  {selectedTrader.live_capital_inr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-[#0A0B0D] p-2.5 border border-white/[0.06]">
                <div className="text-white/50 text-[10px]">Running Trade P&L</div>
                <div
                  className={`mt-0.5 font-semibold ${
                    selectedTrader.floating_pnl_inr >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                  }`}
                >
                  ₹{selectedTrader.floating_pnl_inr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-[#0A0B0D] p-2.5 border border-white/[0.06]">
                <div className="text-white/50 text-[10px]">Overall P&L</div>
                <div
                  className={`mt-0.5 font-semibold ${
                    selectedTrader.overall_pnl_inr >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                  }`}
                >
                  ₹{selectedTrader.overall_pnl_inr.toLocaleString('en-IN')} ({selectedTrader.growth_pct.toFixed(2)}%)
                </div>
              </div>
              <div className="bg-[#0A0B0D] p-2.5 border border-white/[0.06]">
                <div className="text-white/50 text-[10px]">Trades / Profit Trades</div>
                <div className="mt-0.5 font-semibold">
                  {selectedTrader.total_trades} / {selectedTrader.winning_trades}
                </div>
              </div>
              <div className="bg-[#0A0B0D] p-2.5 border border-white/[0.06]">
                <div className="text-white/50 text-[10px]">Avg Holding Time</div>
                <div className="mt-0.5 font-semibold">
                  {formatHolding(selectedTrader.avg_holding_seconds)}
                </div>
              </div>
              <div className="bg-[#0A0B0D] p-2.5 border border-white/[0.06]">
                <div className="text-white/50 text-[10px]">High / Low (Battle)</div>
                <div className="mt-0.5 font-semibold">
                  ₹{selectedTrader.peak_capital_inr.toLocaleString('en-IN')} / ₹
                  {selectedTrader.floor_capital_inr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-[#0A0B0D] p-2.5 border border-white/[0.06] col-span-2 flex justify-between">
                <span>Highest Profit: ₹{selectedTrader.highest_profit_inr.toLocaleString('en-IN')}</span>
                <span>Highest Loss: ₹{selectedTrader.highest_loss_inr.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}