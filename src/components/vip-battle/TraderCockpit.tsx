'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, ShieldAlert } from 'lucide-react';
import { vipApi } from '@/lib/vip-battle/client';
import { computeBattleClock } from '@/lib/vip-battle/clock';
import { computeBrokerPreview } from '@/lib/vip-battle/risk';
import {
  computeHoldSeconds,
  computePositionMarginInr,
  computeUnrealizedPnlInr,
  formatDurationCompact,
  LivePositionRow,
} from '@/lib/vip-battle/telemetry';
import { BattleRecord, MAX_SL_STRIKES, OrderType, SL_GRACE_SECONDS, TradeSide } from '@/lib/vip-battle/types';
import { BattleChatPanel } from './BattleChatPanel';
import { BattleLiveChart } from './BattleLiveChart';

interface Props {
  battleId: string;
  userId?: string;
}

const BASE_PRICES: Record<string, number> = {
  XAUUSD: 2650,
  BTCUSDT: 96500,
  ETHUSDT: 3420,
  EURUSD: 1.085,
};

export function TraderCockpit({ battleId, userId = 'TRADER-01' }: Props) {
  const [battle, setBattle] = useState<BattleRecord | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [symbol, setSymbol] = useState('XAUUSD');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [priceSeries, setPriceSeries] = useState<number[]>([2648, 2649, 2650]);
  const [targetPrice, setTargetPrice] = useState<number>(2640);
  const [quantity, setQuantity] = useState(1);
  const [stopLoss, setStopLoss] = useState<string>('');
  const [takeProfit, setTakeProfit] = useState<string>('');
  const [trades, setTrades] = useState<LivePositionRow[]>([]);
  const [strikes, setStrikes] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const marketPrice = priceSeries[priceSeries.length - 1] ?? BASE_PRICES[symbol] ?? 2650;

  const loadSession = useCallback(async () => {
    const res = await vipApi<{ battle?: BattleRecord; trades?: LivePositionRow[]; strikes?: number }>(
      '/api/vip-battle/session?battleId=' + encodeURIComponent(battleId) + '&userId=' + encodeURIComponent(userId)
    );
    const b = res.data?.battle;
    if (res.ok && b) {
      setBattle(b);
      if (typeof res.data?.strikes === 'number') setStrikes(res.data.strikes);
      if (Array.isArray(res.data?.trades)) setTrades(res.data.trades);
      const allowed = b.allowed_symbols ?? [];
      if (allowed.length) {
        setSymbol((prev) => (allowed.includes(prev) ? prev : allowed[0]));
      }
    }
  }, [battleId, userId]);

  useEffect(() => {
    const seed = BASE_PRICES[symbol] ?? 2650;
    setPriceSeries([seed * 0.999, seed * 0.9995, seed]);
  }, [symbol]);

  useEffect(() => {
    void loadSession();
    const poll = window.setInterval(() => void loadSession(), 2500);
    const tick = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      setPriceSeries((prev) => {
        const last = prev[prev.length - 1] ?? BASE_PRICES[symbol] ?? 2650;
        const step = last * (Math.random() - 0.495) * 0.0022;
        const next = Math.max(0.0001, Number((last + step).toFixed(symbol === 'EURUSD' ? 5 : 2)));
        return [...prev.slice(-59), next];
      });
    }, 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [loadSession, symbol]);

  const clock = computeBattleClock(battle, nowMs);
  const effectiveLeverage = battle?.leverage ?? 100;
  const startingCapital = Number(battle?.starting_capital_inr ?? battle?.starting_capital ?? 100000);

  const portfolio = useMemo(() => {
    let usedMargin = 0;
    let unrealizedPnl = 0;
    let realizedPnl = 0;

    for (const tr of trades) {
      if (tr.status === 'OPEN') {
        usedMargin += computePositionMarginInr({ ...tr, leverage: effectiveLeverage });
        unrealizedPnl += computeUnrealizedPnlInr({ ...tr, markPrice: marketPrice });
      } else if (tr.status === 'CLOSED') {
        realizedPnl += Number(tr.realizedPnl ?? 0);
      }
    }

    const totalEquity = startingCapital + realizedPnl + unrealizedPnl;
    const freeMargin = Math.max(0, totalEquity - usedMargin);
    return { usedMargin, unrealizedPnl, realizedPnl, freeMargin, totalEquity };
  }, [trades, effectiveLeverage, marketPrice, startingCapital]);

  const preview = computeBrokerPreview({
    side: 'BUY',
    orderType,
    marketPrice,
    targetPrice,
    quantity,
    battleLeverage: effectiveLeverage,
    stopLoss: stopLoss ? Number(stopLoss) : null,
    takeProfit: takeProfit ? Number(takeProfit) : null,
    availableBalanceInr: portfolio.freeMargin,
  });

  const canTrade = clock.isLive && !clock.isLocking && !clock.isEnded;

  async function placeOrder(nextSide: TradeSide) {
    setStatusMsg(null);
    const currentPreview = computeBrokerPreview({
      side: nextSide,
      orderType,
      marketPrice,
      targetPrice,
      quantity,
      battleLeverage: effectiveLeverage,
      stopLoss: stopLoss ? Number(stopLoss) : null,
      takeProfit: takeProfit ? Number(takeProfit) : null,
      availableBalanceInr: portfolio.freeMargin,
    });

    if (currentPreview.requiredMarginInr > portfolio.freeMargin) { setStatusMsg('Insufficient free margin for this quantity.'); return; }
    const res = await vipApi<{ trade?: LivePositionRow }>('/api/vip-battle/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        battleId,
        userId,
        symbol,
        side: nextSide,
        orderType,
        entryPrice: currentPreview.entryPrice,
        targetPrice: orderType === 'MARKET' ? null : targetPrice,
        quantity,
        leverage: effectiveLeverage,
        stopLoss: stopLoss ? Number(stopLoss) : null,
        takeProfit: takeProfit ? Number(takeProfit) : null,
      }),
    });

    if (!res.ok) {
      setStatusMsg(res.error ?? 'Order rejected');
      return;
    }
    setStatusMsg(orderType + ' ' + nextSide + ' executed at ' + currentPreview.entryPrice + ' (' + effectiveLeverage + 'x)');
    await loadSession();
  }

  async function handleTradeAction(tradeId: string, action: 'CLOSE' | 'SET_SL', nextSl?: number) {
    const res = await vipApi('/api/vip-battle/session', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ battleId, userId, tradeId, action, stopLoss: nextSl, exitPrice: marketPrice }),
    });
    if (res.ok) await loadSession();
  }

  const openPositions = trades.filter((t) => t.status === 'OPEN' || t.status === 'PENDING');
  const closedPositions = trades.filter((t) => t.status === 'CLOSED');

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#07090f] p-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0c111b] p-4">
        <div>
          <div className="text-xs font-bold uppercase text-amber-400">
            {battle?.status ?? 'LOBBY'} · LEVERAGE {effectiveLeverage}X
          </div>
          <div className="text-lg font-black text-white">{battle?.title ?? battleId}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5" /> Strikes {strikes}/{MAX_SL_STRIKES} (SL Grace {SL_GRACE_SECONDS}s)
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-sm font-black text-emerald-300">
            <Clock className="h-4 w-4" />
            {clock.isLocking ? 'LOCK ' + clock.lockRemainingSec + 's' : clock.formatted}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-[#0c111b] p-3 text-xs">
          <div className="text-slate-400">Capital</div>
          <div className="font-mono font-bold text-white">₹{startingCapital.toFixed(0)}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0c111b] p-3 text-xs">
          <div className="text-slate-400">Used Margin</div>
          <div className="font-mono font-bold text-amber-300">₹{portfolio.usedMargin.toFixed(2)}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0c111b] p-3 text-xs">
          <div className="text-slate-400">Free Margin</div>
          <div className="font-mono font-bold text-sky-300">₹{portfolio.freeMargin.toFixed(2)}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0c111b] p-3 text-xs">
          <div className="text-slate-400">Live PnL</div>
          <div className={portfolio.unrealizedPnl >= 0 ? 'font-mono font-bold text-emerald-300' : 'font-mono font-bold text-rose-300'}>
            ₹{portfolio.unrealizedPnl.toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0c111b] p-3 text-xs">
          <div className="text-slate-400">Equity</div>
          <div className="font-mono font-bold text-white">₹{portfolio.totalEquity.toFixed(2)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0c111b] p-4 lg:col-span-2">
          <BattleLiveChart
            symbol={symbol}
            prices={priceSeries}
            stopLoss={stopLoss ? Number(stopLoss) : null}
            takeProfit={takeProfit ? Number(takeProfit) : null}
          />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select value={symbol} onChange={(e) => setSymbol(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs">
              {(battle?.allowed_symbols ?? ['XAUUSD', 'BTCUSDT', 'ETHUSDT', 'EURUSD']).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select value={orderType} onChange={(e) => setOrderType(e.target.value as OrderType)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs">
              <option value="MARKET">MARKET (Instant)</option>
              <option value="LIMIT">LIMIT (Target Price)</option>
              <option value="STOP">STOP (Breakout Price)</option>
            </select>
            <div className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 font-mono text-xs text-emerald-300">
              CMP {marketPrice.toFixed(symbol === 'EURUSD' ? 5 : 2)}
            </div>
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(0.01, Number(e.target.value)))}
              placeholder="Qty"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs"
            />
          </div>

          {orderType !== 'MARKET' && (
            <input
              type="number"
              value={targetPrice}
              onChange={(e) => setTargetPrice(Number(e.target.value))}
              placeholder="Target / Trigger Price"
              className="w-full rounded-lg border border-amber-500/40 bg-slate-950 px-3 py-2 text-xs"
            />
          )}

          <div className="grid grid-cols-2 gap-2">
            <input value={stopLoss} onChange={(e) => setStopLoss(e.target.value)} placeholder="Stop Loss (Optional, 180s grace)" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs" />
            <input value={takeProfit} onChange={(e) => setTakeProfit(e.target.value)} placeholder="Take Profit (Optional)" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs" />
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs sm:grid-cols-4">
            <div><span className="text-slate-400">Margin:</span> <span className="font-bold text-white">₹{preview.requiredMarginInr.toFixed(2)}</span></div>
            <div><span className="text-slate-400">Est. Loss:</span> <span className="font-bold text-rose-300">{preview.estLossInr !== null ? '₹' + preview.estLossInr : '—'}</span></div>
            <div><span className="text-slate-400">Est. Profit:</span> <span className="font-bold text-emerald-300">{preview.estProfitInr !== null ? '₹' + preview.estProfitInr : '—'}</span></div>
            <div><span className="text-slate-400">R:R:</span> <span className="font-bold text-amber-300">{preview.rrLabel}</span></div>
          </div>

          <div className="flex gap-2">
            <button type="button" disabled={!canTrade} onClick={() => void placeOrder('BUY')} className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-black text-slate-950 disabled:opacity-40">
              BUY ({effectiveLeverage}x)
            </button>
            <button type="button" disabled={!canTrade} onClick={() => void placeOrder('SELL')} className="flex-1 rounded-xl bg-rose-500 py-2.5 text-xs font-black text-white disabled:opacity-40">
              SELL ({effectiveLeverage}x)
            </button>
          </div>
          {statusMsg && <div className="text-xs text-amber-300">{statusMsg}</div>}
        </div>

        <BattleChatPanel battleId={battleId} senderId={userId} senderName={userId} senderRole="TRADER" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0c111b] p-4">
          <div className="text-xs font-bold uppercase text-amber-300">Open & Pending Orders ({openPositions.length})</div>
          {openPositions.map((pos) => {
            const uPnl = computeUnrealizedPnlInr({ ...pos, markPrice: marketPrice });
            const hold = formatDurationCompact(computeHoldSeconds(pos.openedAt, null, nowMs));
            return (
              <div key={pos.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
                <div>
                  <div className="font-bold text-white">{pos.symbol} · {pos.side} · {pos.orderType} ({pos.status})</div>
                  <div className="text-slate-400">Entry {pos.entryPrice} · Hold {hold} · SL {pos.stopLoss ?? 'None'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={uPnl >= 0 ? 'font-mono font-bold text-emerald-300' : 'font-mono font-bold text-rose-300'}>
                    ₹{uPnl.toFixed(2)}
                  </span>
                  {!pos.stopLoss && (
                    <button type="button" onClick={() => void handleTradeAction(pos.id, 'SET_SL', Number((marketPrice * 0.99).toFixed(2)))} className="rounded border border-amber-500/40 px-2 py-1 text-[11px] text-amber-300">
                      Add SL
                    </button>
                  )}
                  <button type="button" onClick={() => void handleTradeAction(pos.id, 'CLOSE')} className="rounded bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-300">
                    Close
                  </button>
                </div>
              </div>
            );
          })}
          {openPositions.length === 0 && <div className="text-xs text-slate-500">No open positions.</div>}
        </div>

        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0c111b] p-4">
          <div className="text-xs font-bold uppercase text-slate-300">Trade History ({closedPositions.length})</div>
          {closedPositions.map((pos) => (
            <div key={pos.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
              <div>
                <div className="font-bold text-white">{pos.symbol} · {pos.side} ({pos.closedReason ?? 'CLOSED'})</div>
                <div className="text-slate-400">Entry {pos.entryPrice} → Exit {pos.exitPrice ?? marketPrice}</div>
              </div>
              <div className={pos.realizedPnl >= 0 ? 'font-mono font-bold text-emerald-300' : 'font-mono font-bold text-rose-300'}>
                ₹{Number(pos.realizedPnl).toFixed(2)}
              </div>
            </div>
          ))}
          {closedPositions.length === 0 && <div className="text-xs text-slate-500">No closed trades yet.</div>}
        </div>
      </div>
    </div>
  );
}