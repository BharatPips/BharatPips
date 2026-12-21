'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface CandleBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface TraderTradeRow {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  order_type: 'market' | 'limit' | 'stop';
  status: 'pending' | 'open' | 'closed' | 'cancelled';
  lots: number;
  leverage_used: number;
  margin_locked_inr: number;
  entry_price: number | null;
  exit_price: number | null;
  sl_price: number | null;
  tp_price: number | null;
  sl_tp_confirmed: boolean;
  swap_charged_inr: number;
  floating_pnl_inr: number;
  realized_pnl_inr: number | null;
  opened_at: string | null;
  closed_at: string | null;
  holding_seconds: number | null;
}

export interface RankRow {
  rank: number;
  battle_code: string;
  display_name: string;
  growth_pct: number;
  total_trades: number;
  winning_trades: number;
  is_self?: boolean;
}

interface TraderCockpitProps {
  battleId: string;
  userId: string;
  battleCode: string;
  seatLabel?: string | null;
  status: 'waiting' | 'live' | 'paused' | 'frozen' | 'ended';
  remainingSeconds: number;
  leverage: number;
  swapEnabled: boolean;
  startingCapitalInr: number;
  cashBalanceInr: number;
  marginUsedInr: number;
  breachBufferPct: number;
  isBreached: boolean;
  breachStamp?: { price: number; lossInr: number } | null;
  symbol: string;
  timeframe: string;
  onTimeframeChange: (tf: string) => void;
  candles: CandleBar[];
  livePrice: number;
  tickFlash: 'up' | 'down' | null;
  trades: TraderTradeRow[];
  topThreeRanks: RankRow[];
  selfRank?: RankRow | null;
  onPlaceMarketOrder: (side: 'buy' | 'sell', lots: number, sl: number | null, tp: number | null) => Promise<void> | void;
  onConfirmSlTp: (tradeId: string, sl: number | null, tp: number | null, estLoss: number, estProfit: number) => Promise<void> | void;
  onCloseBatch: (mode: 'all' | 'winners' | 'losers') => Promise<void> | void;
  onCancelPending: (tradeId: string) => Promise<void> | void;
}

function formatHm(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function formatHolding(sec: number | null): string {
  if (!sec || sec <= 0) return '0s';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
}

export function TraderCockpit({
  battleId,
  userId,
  battleCode,
  seatLabel,
  status,
  remainingSeconds,
  leverage,
  swapEnabled,
  startingCapitalInr,
  cashBalanceInr,
  marginUsedInr,
  breachBufferPct,
  isBreached,
  breachStamp,
  symbol,
  timeframe,
  onTimeframeChange,
  candles,
  livePrice,
  tickFlash,
  trades,
  topThreeRanks,
  selfRank,
  onPlaceMarketOrder,
  onConfirmSlTp,
  onCloseBatch,
  onCancelPending,
}: TraderCockpitProps) {
  const [lots, setLots] = useState<number>(0.1);
  const [draftSl, setDraftSl] = useState<string>('');
  const [draftTp, setDraftTp] = useState<string>('');
  const [candleLocked, setCandleLocked] = useState<boolean>(false);
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const chartScrollRef = useRef<HTMLDivElement | null>(null);

  const openTrades = useMemo(() => trades.filter((t) => t.status === 'open'), [trades]);
  const pendingTrades = useMemo(() => trades.filter((t) => t.status === 'pending'), [trades]);
  const closedTrades = useMemo(() => trades.filter((t) => t.status === 'closed'), [trades]);

  const floatingPnlInr = useMemo(
    () => Number(openTrades.reduce((acc, t) => acc + Number(t.floating_pnl_inr || 0), 0).toFixed(2)),
    [openTrades]
  );

  const liveCapitalInr = Number((cashBalanceInr + floatingPnlInr).toFixed(2));
  const freeMarginInr = Number((liveCapitalInr - marginUsedInr).toFixed(2));
  const overallPnlInr = Number((liveCapitalInr - startingCapitalInr).toFixed(2));
  const overallPnlPct =
    startingCapitalInr > 0 ? Number(((overallPnlInr / startingCapitalInr) * 100).toFixed(2)) : 0;
  const livePnlPct =
    startingCapitalInr > 0 ? Number(((floatingPnlInr / startingCapitalInr) * 100).toFixed(2)) : 0;

  const marginCallWarning = freeMarginInr < startingCapitalInr * 0.15 && !isBreached;
  const canTrade = status === 'live' && !isBreached;

  const slNum = draftSl.trim() === '' ? null : Number(draftSl);
  const tpNum = draftTp.trim() === '' ? null : Number(draftTp);
  const estLossInr =
    slNum && Number.isFinite(slNum) ? Number((Math.abs(livePrice - slNum) * lots * 100 * 84).toFixed(2)) : 0;
  const estProfitInr =
    tpNum && Number.isFinite(tpNum) ? Number((Math.abs(tpNum - livePrice) * lots * 100 * 84).toFixed(2)) : 0;

  const selectedTrade = useMemo(
    () => trades.find((t) => t.id === selectedTradeId) ?? null,
    [trades, selectedTradeId]
  );

  useEffect(() => {
    if (!candleLocked && chartScrollRef.current) {
      chartScrollRef.current.scrollLeft = chartScrollRef.current.scrollWidth;
    }
  }, [candles.length, candleLocked]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.altKey && e.key.toLowerCase() === 'x' && canTrade) {
        e.preventDefault();
        void onCloseBatch('all');
      } else if (e.altKey && e.key.toLowerCase() === 'c' && canTrade && pendingTrades[0]) {
        e.preventDefault();
        void onCancelPending(pendingTrades[0].id);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canTrade, onCloseBatch, onCancelPending, pendingTrades]);

  const { minPrice, maxPrice } = useMemo(() => {
    if (candles.length === 0) return { minPrice: livePrice * 0.99, maxPrice: livePrice * 1.01 };
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of candles) {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
    }
    return { minPrice: lo, maxPrice: Math.max(hi, lo + 0.0001) };
  }, [candles, livePrice]);

  async function handleOrder(side: 'buy' | 'sell') {
    if (!canTrade) return;
    setBusy(true);
    try {
      await onPlaceMarketOrder(side, lots, slNum, tpNum);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDraft() {
    if (!canTrade || !selectedTrade) return;
    setBusy(true);
    try {
      await onConfirmSlTp(selectedTrade.id, slNum, tpNum, estLossInr, estProfitInr);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="bg-[#0A0B0D] text-[#E6E8EC] border border-white/[0.08] flex flex-col gap-3 p-3"
      data-battle-id={battleId}
      data-user-id={userId}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-2.5">
          <span className="text-[#C8A96A] font-semibold">{battleCode}</span>
          {seatLabel && <span className="px-1.5 py-0.5 bg-[#111317] border border-white/[0.08]">{seatLabel}</span>}
          <span className="uppercase px-2 py-0.5 border border-white/[0.12] bg-[#111317]">{status}</span>
          <span className="text-white/75">{formatHm(remainingSeconds)}</span>
          <span className="text-white/55">{leverage}x</span>
          {swapEnabled && (
            <span className="px-1.5 py-0.5 text-[10px] border border-[#C8A96A]/40 text-[#C8A96A]">
              INR Swap Active
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-white/50">{symbol}</span>
          <span
            className={`px-2 py-0.5 font-semibold transition-colors duration-150 ${
              tickFlash === 'up'
                ? 'bg-[#10B981]/20 text-[#10B981]'
                : tickFlash === 'down'
                  ? 'bg-[#EF4444]/20 text-[#EF4444]'
                  : 'bg-[#111317] text-white'
            }`}
          >
            {livePrice.toFixed(5)}
          </span>
        </div>
      </div>

      {/* Live INR Strip */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-xs font-mono tabular-nums">
        <div className="bg-[#111317] border border-white/[0.06] p-2.5">
          <div className="text-[10px] text-white/50 uppercase">Start Capital</div>
          <div className="mt-0.5">₹{startingCapitalInr.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-2.5">
          <div className="text-[10px] text-white/50 uppercase">Current Capital</div>
          <div className="mt-0.5 font-semibold">₹{liveCapitalInr.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-2.5">
          <div className="text-[10px] text-white/50 uppercase">Margin / Free</div>
          <div className="mt-0.5">
            ₹{marginUsedInr.toLocaleString('en-IN')} / ₹{freeMarginInr.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-2.5">
          <div className="text-[10px] text-white/50 uppercase">Live P&L</div>
          <div className={`mt-0.5 ${floatingPnlInr >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
            ₹{floatingPnlInr.toLocaleString('en-IN')} ({livePnlPct}%)
          </div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-2.5">
          <div className="text-[10px] text-white/50 uppercase">Overall P&L</div>
          <div className={`mt-0.5 ${overallPnlInr >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
            ₹{overallPnlInr.toLocaleString('en-IN')} ({overallPnlPct}%)
          </div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-2.5">
          <div className="text-[10px] text-white/50 uppercase">Breach Buffer</div>
          <div className="mt-1 h-1.5 w-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-[#EF4444]"
              style={{ width: `${Math.min(100, Math.max(0, breachBufferPct))}%` }}
            />
          </div>
        </div>
      </div>

      {marginCallWarning && (
        <div className="text-xs px-3 py-1.5 border border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#F59E0B]">
          Margin Call Warning: Free margin is running low.
        </div>
      )}

      {isBreached && (
        <div className="text-xs px-3 py-2 border border-[#EF4444] bg-[#EF4444]/15 text-[#FCA5A5] font-mono">
          BREACH LOCK ACTIVE — Trading disabled; chat remains open.
          {breachStamp && (
            <span className="ml-2">
              Trigger {breachStamp.price.toFixed(5)} · Loss ₹{breachStamp.lossInr.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      )}

      {/* Main Grid: Clean Chart + Ticket */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-8 bg-[#111317] border border-white/[0.06] p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1">
              {['1m', '5m', '15m', '1h', '4h', '1D'].map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => onTimeframeChange(tf)}
                  className={`px-2 py-1 font-mono ${
                    timeframe === tf ? 'bg-white text-[#0A0B0D] font-semibold' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCandleLocked((v) => !v)}
                className="px-2 py-1 border border-white/[0.12] text-[11px]"
              >
                {candleLocked ? 'Unlock Scroll' : 'Lock Candles'}
              </button>
              {candleLocked && (
                <button
                  type="button"
                  onClick={() => setCandleLocked(false)}
                  className="px-2 py-1 bg-[#10B981] text-[#0A0B0D] text-[11px] font-semibold"
                >
                  Live
                </button>
              )}
            </div>
          </div>

          <div
            ref={chartScrollRef}
            className="h-72 overflow-x-auto border border-white/[0.05] bg-[#0A0B0D] flex items-end gap-1 px-3 py-4"
          >
            {candles.map((c, i) => {
              const span = Math.max(0.0001, maxPrice - minPrice);
              const bodyTop = ((maxPrice - Math.max(c.open, c.close)) / span) * 100;
              const bodyH = Math.max(2, (Math.abs(c.close - c.open) / span) * 100);
              const bull = c.close >= c.open;
              return (
                <div key={`${c.time}-${i}`} className="relative h-full w-2.5 shrink-0">
                  <div
                    className={`w-full ${bull ? 'bg-[#10B981]' : 'bg-[#EF4444]'}`}
                    style={{ marginTop: `${bodyTop}%`, height: `${bodyH}%` }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Execution Desk */}
        <div className="lg:col-span-4 bg-[#111317] border border-white/[0.06] p-3 flex flex-col gap-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="uppercase tracking-[0.12em] text-white/60">Execution Ticket</span>
            <span className="text-[10px] text-white/45 font-mono">Alt+X Close All</span>
          </div>

          <div className="flex gap-1.5 font-mono">
            {[0.05, 0.1, 0.5, 1.0].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setLots(preset)}
                className={`flex-1 py-1 border ${
                  lots === preset ? 'border-[#C8A96A] text-[#C8A96A]' : 'border-white/[0.1] text-white/65'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-white/50">Draft SL</span>
              <input
                value={draftSl}
                onChange={(e) => setDraftSl(e.target.value)}
                placeholder="Optional"
                className="bg-[#0A0B0D] border border-white/[0.12] px-2 py-1.5"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-white/50">Draft TP</span>
              <input
                value={draftTp}
                onChange={(e) => setDraftTp(e.target.value)}
                placeholder="Optional"
                className="bg-[#0A0B0D] border border-white/[0.12] px-2 py-1.5"
              />
            </label>
          </div>

          <div className="text-[11px] font-mono text-white/65 flex justify-between border-y border-white/[0.06] py-1.5">
            <span>Est. Loss: ₹{estLossInr.toLocaleString('en-IN')}</span>
            <span>Est. Profit: ₹{estProfitInr.toLocaleString('en-IN')}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canTrade || busy}
              onClick={() => handleOrder('buy')}
              className="py-2 bg-[#10B981] text-[#0A0B0D] font-semibold disabled:opacity-40 active:scale-[0.98]"
            >
              BUY
            </button>
            <button
              type="button"
              disabled={!canTrade || busy}
              onClick={() => handleOrder('sell')}
              className="py-2 bg-[#EF4444] text-white font-semibold disabled:opacity-40 active:scale-[0.98]"
            >
              SELL
            </button>
          </div>

          <button
            type="button"
            disabled={!canTrade || !selectedTrade || busy}
            onClick={handleConfirmDraft}
            className="py-1.5 border border-[#C8A96A] text-[#C8A96A] font-medium disabled:opacity-40 active:scale-[0.98]"
          >
            Confirm SL/TP {selectedTrade ? `(${selectedTrade.symbol})` : ''}
          </button>

          <div className="grid grid-cols-3 gap-1.5 pt-1 text-[11px]">
            <button
              type="button"
              disabled={!canTrade || busy}
              onClick={() => onCloseBatch('all')}
              className="py-1 border border-white/[0.12] hover:border-white/30 disabled:opacity-40"
            >
              Close All
            </button>
            <button
              type="button"
              disabled={!canTrade || busy}
              onClick={() => onCloseBatch('winners')}
              className="py-1 border border-[#10B981]/40 text-[#10B981] disabled:opacity-40"
            >
              Winners
            </button>
            <button
              type="button"
              disabled={!canTrade || busy}
              onClick={() => onCloseBatch('losers')}
              className="py-1 border border-[#EF4444]/40 text-[#EF4444] disabled:opacity-40"
            >
              Losers
            </button>
          </div>
        </div>
      </div>

      {/* Compact Rank Strip: Top 3 + Self */}
      <div className="bg-[#111317] border border-white/[0.06] p-2.5 text-xs font-mono tabular-nums">
        <div className="text-[10px] uppercase tracking-[0.12em] text-white/50 mb-1.5">
          Rank Board (Top 3 + You)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          {[...topThreeRanks.slice(0, 3), ...(selfRank && selfRank.rank > 3 ? [selfRank] : [])].map((r) => (
            <div
              key={`${r.rank}-${r.battle_code}`}
              className={`px-2.5 py-1.5 border flex items-center justify-between ${
                r.is_self ? 'border-[#C8A96A] bg-[#171A21]' : 'border-white/[0.06] bg-[#0A0B0D]'
              }`}
            >
              <span>
                #{r.rank} <strong className="text-[#C8A96A]">{r.battle_code}</strong> {r.display_name}
              </span>
              <span className={r.growth_pct >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'}>
                {r.growth_pct.toFixed(2)}% ({r.winning_trades}/{r.total_trades})
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Trades & Click Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs font-mono tabular-nums">
        <div className="lg:col-span-8 bg-[#111317] border border-white/[0.06] p-3 space-y-2">
          <div className="text-[10px] uppercase tracking-[0.12em] text-white/50">
            Positions ({openTrades.length} Open · {pendingTrades.length} Pending · {closedTrades.length} Closed)
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-white/[0.06]">
            {trades.map((t) => (
              <div
                key={t.id}
                onClick={() => setSelectedTradeId(t.id)}
                className={`py-1.5 px-2 flex items-center justify-between cursor-pointer ${
                  selectedTradeId === t.id ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div>
                  <span className={t.side === 'buy' ? 'text-[#10B981]' : 'text-[#EF4444]'}>
                    {t.side.toUpperCase()}
                  </span>{' '}
                  {t.symbol} {t.lots}L · <span className="uppercase text-white/55">{t.status}</span>
                </div>
                <div className="flex items-center gap-3">
                  {t.status === 'pending' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onCancelPending(t.id);
                      }}
                      className="text-[#EF4444] underline"
                    >
                      Cancel
                    </button>
                  )}
                  <span
                    className={
                      Number(t.status === 'closed' ? t.realized_pnl_inr : t.floating_pnl_inr) >= 0
                        ? 'text-[#10B981]'
                        : 'text-[#EF4444]'
                    }
                  >
                    ₹{Number(t.status === 'closed' ? t.realized_pnl_inr : t.floating_pnl_inr).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#111317] border border-white/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-[0.12em] text-white/50 mb-2">
            Trade Receipt Inspector
          </div>
          {!selectedTrade ? (
            <p className="text-white/45">Click any open or closed trade to inspect details.</p>
          ) : (
            <div className="space-y-1">
              <div>Side: {selectedTrade.side.toUpperCase()} ({selectedTrade.leverage_used}x)</div>
              <div>Entry: {selectedTrade.entry_price ?? '—'} · Exit: {selectedTrade.exit_price ?? '—'}</div>
              <div>SL/TP Confirmed: {selectedTrade.sl_tp_confirmed ? 'YES' : 'NO'}</div>
              <div>Swap Charged: ₹{selectedTrade.swap_charged_inr.toLocaleString('en-IN')}</div>
              <div>Holding Time: {formatHolding(selectedTrade.holding_seconds)}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}