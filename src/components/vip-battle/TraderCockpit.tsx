'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, ShieldAlert } from 'lucide-react';
import { vipApi } from '@/lib/vip-battle/client';
import { computeBattleClock } from '@/lib/vip-battle/clock';
import { computeBrokerPreview } from '@/lib/vip-battle/risk';
import { BattleRecord, MAX_SL_STRIKES, OrderType, SL_GRACE_SECONDS, TradeSide } from '@/lib/vip-battle/types';
import { BattleChatPanel } from './BattleChatPanel';

interface Props {
  battleId: string;
  userId?: string;
}

export function TraderCockpit({ battleId, userId = 'TRADER-01' }: Props) {
  const [battle, setBattle] = useState<BattleRecord | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [symbol, setSymbol] = useState('XAUUSD');
  const [side, setSide] = useState<TradeSide>('BUY');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [marketPrice, setMarketPrice] = useState(2650);
  const [targetPrice, setTargetPrice] = useState<number>(2640);
  const [quantity, setQuantity] = useState(1);
  const [stopLoss, setStopLoss] = useState<string>('');
  const [takeProfit, setTakeProfit] = useState<string>('');
  const [strikes, setStrikes] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    const res = await vipApi<{ battle?: BattleRecord; strikes?: number }>('/api/vip-battle/session?battleId=' + encodeURIComponent(battleId));
    const battleData = res.data?.battle;
    if (res.ok && battleData) {
      setBattle(battleData);
      if (typeof res.data?.strikes === 'number') setStrikes(res.data.strikes);
      const allowedSyms = battleData.allowed_symbols ?? [];
      if (allowedSyms.length) {
        setSymbol((prev) => (allowedSyms.includes(prev) ? prev : allowedSyms[0]));
      }
    }
  }, [battleId]);

  useEffect(() => {
    void loadSession();
    const poll = window.setInterval(() => void loadSession(), 2500);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [loadSession]);

  const clock = computeBattleClock(battle, nowMs);
  const effectiveLeverage = battle?.leverage ?? 100;
  const preview = computeBrokerPreview({
    side,
    orderType,
    marketPrice,
    targetPrice,
    quantity,
    battleLeverage: effectiveLeverage,
    stopLoss: stopLoss ? Number(stopLoss) : null,
    takeProfit: takeProfit ? Number(takeProfit) : null,
    availableBalanceInr: Number(battle?.starting_capital_inr ?? 100000),
  });

  const canTrade = clock.isLive && !clock.isLocking && !clock.isEnded;

  async function placeOrder(nextSide: TradeSide) {
    setSide(nextSide);
    setStatusMsg(null);
    const res = await vipApi('/api/vip-battle/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        battleId,
        userId,
        symbol,
        side: nextSide,
        orderType,
        entryPrice: preview.entryPrice,
        targetPrice: orderType === 'MARKET' ? null : targetPrice,
        quantity,
        leverage: effectiveLeverage,
        stopLoss: stopLoss ? Number(stopLoss) : null,
        takeProfit: takeProfit ? Number(takeProfit) : null,
      }),
    });
    setStatusMsg(res.ok ? orderType + ' ' + nextSide + ' placed at ' + preview.entryPrice + ' (' + effectiveLeverage + 'x)' : (res.error ?? 'Order rejected'));
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#07090f] p-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0c111b] p-4">
        <div>
          <div className="text-xs font-bold uppercase text-amber-400">{battle?.status ?? 'LOBBY'} · Leverage {effectiveLeverage}x</div>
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0c111b] p-4 lg:col-span-2">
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
            <input type="number" value={marketPrice} onChange={(e) => setMarketPrice(Number(e.target.value))} placeholder="CMP" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs" />
            <input type="number" value={quantity} onChange={(e) => setQuantity(Math.max(0.01, Number(e.target.value)))} placeholder="Qty" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs" />
          </div>

          {orderType !== 'MARKET' && (
            <input type="number" value={targetPrice} onChange={(e) => setTargetPrice(Number(e.target.value))} placeholder="Target / Trigger Price" className="w-full rounded-lg border border-amber-500/40 bg-slate-950 px-3 py-2 text-xs" />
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
    </div>
  );
}