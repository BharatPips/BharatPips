'use client';

import { computeTradeRiskPreview, type OrderExecutionMode } from '@/lib/vip-battle/risk';
import { computeBattleClock } from '@/lib/vip-battle/clock';
import { MAX_SL_STRIKES } from '@/lib/vip-battle/types';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ShieldAlert, TrendingUp, TrendingDown, Lock, Clock, Flame } from 'lucide-react';

interface TradeRow {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  lot_size: number;
  entry_price: number;
  sl_price: number | null;
  tp_price: number | null;
  sl_grace_deadline: string | null;
  status: 'OPEN' | 'CLOSED';
  floating_pnl_inr: number;
  realized_pnl_inr: number;
}

interface RankRow {
  userId: string;
  displayName: string;
  equityInr: number;
  breached: boolean;
  rank: number;
}

function LiveMarketChart({ symbol }: { symbol: string }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.innerHTML = '';

    const upper = symbol.trim().toUpperCase();
    const tvSymbol = upper.includes(':')
      ? upper
      : upper.endsWith('USDT') || upper === 'BTC' || upper === 'ETH' || upper === 'SOL'
      ? `BINANCE:${upper.endsWith('USDT') ? upper : `${upper}USDT`}`
      : `OANDA:${upper}`;

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.async = true;
    script.type = 'text/javascript';
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol: tvSymbol,
      interval: '5',
      timezone: 'Asia/Kolkata',
      theme: 'dark',
      style: '1',
      locale: 'en',
      allow_symbol_change: true,
      hide_side_toolbar: false,
      support_host: 'https://www.tradingview.com',
    });

    el.appendChild(script);
    return () => {
      el.innerHTML = '';
    };
  }, [symbol]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-amber-300">Live Chart ({symbol})</span>
        <span className="text-slate-400 font-mono">BTCUSDT · ETHUSDT · XAUUSD</span>
      </div>
      <div className="h-[380px] w-full overflow-hidden rounded-xl border border-slate-800/80">
        <div ref={containerRef} className="tradingview-widget-container h-full w-full" />
      </div>
    </div>
  );
}

export function TraderCockpit({
  battleId,
  initialUserId = 'BP001',
  initialName = 'VIP Trader',
}: {
  battleId: string;
  initialUserId?: string;
  initialName?: string;
}) {
  const [userId, setUserId] = useState(initialUserId);
  const [displayName, setDisplayName] = useState(initialName);
  const [passcode, setPasscode] = useState('');
  const [joined, setJoined] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [battle, setBattle] = useState<Record<string, unknown> | null>(null);
  const [leaderboard, setLeaderboard] = useState<RankRow[]>([]);
  const [trades, setTrades] = useState<TradeRow[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Trade ticket
  const [symbol, setSymbol] = useState('XAUUSD');
  const [lotSize, setLotSize] = useState(0.2);
  const [entryPrice, setEntryPrice] = useState(2650.5);
  const [slPrice, setSlPrice] = useState<string>('2640.0');
  const [tpPrice, setTpPrice] = useState<string>('2670.0');
  const [oneClick, setOneClick] = useState(true);
  const [livePrice, setLivePrice] = useState<number>(2650.5);

    useEffect(() => {
    let active = true;
    const sym = symbol.trim().toUpperCase();
    const isCrypto = sym.endsWith('USDT') || sym === 'BTC' || sym === 'ETH' || sym === 'SOL';
    const pair = isCrypto ? (sym.endsWith('USDT') ? sym : `${sym}USDT`) : null;

    const pull = async () => {
      try {
        if (pair) {
          const r = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${encodeURIComponent(pair)}`, { cache: 'no-store' });
          if (r.ok) {
            const j = (await r.json()) as { price?: string };
            const p = Number(j.price);
            if (active && Number.isFinite(p) && p > 0) {
              setLivePrice(p);
              setEntryPrice(p);
              return;
            }
          }
        }
        if (active && sym.includes('XAU')) {
          setLivePrice((prev) => (prev >= 3000 ? prev : 3598.96));
          setEntryPrice((prev) => (prev >= 3000 ? prev : 3598.96));
        }
      } catch {
        // keep last known price
      }
    };
    void pull();
    const id = setInterval(() => void pull(), 3000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [symbol]);

  const refresh = useCallback(async () => {
    const res = await fetch(
      `/api/vip-battle/session?battleId=${encodeURIComponent(battleId)}&userId=${encodeURIComponent(userId)}&role=TRADER`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    if (data?.ok) {
      setBattle(data.battle);
      setLeaderboard(data.leaderboard ?? []);
      setTrades(data.ownTrades ?? []);
    }
  }, [battleId, userId]);

  useEffect(() => {
    if (!joined) return;
    void refresh();
    const t = setInterval(() => void refresh(), 2000);
    return () => clearInterval(t);
  }, [joined, refresh]);

  useEffect(() => {
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const joinTrader = async () => {
    setErrorMsg(null);
    const res = await fetch('/api/vip-battle/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'JOIN',
        battleId,
        userId,
        displayName,
        passcode,
        kycVerified: true,
      }),
    });
    const data = await res.json();
    if (!data?.ok) {
      setErrorMsg(data?.error ?? 'Passcode rejected.');
      return;
    }
    if (data.role !== 'TRADER') {
      setErrorMsg('Enter the TRADER PASS to open the Trader Cockpit.');
      return;
    }
    setJoined(true);
    await refresh();
  };

  const openTrade = async (side: 'BUY' | 'SELL') => {
    setErrorMsg(null);
    const res = await fetch('/api/vip-battle/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'OPEN_TRADE',
        battleId,
        userId,
        displayName,
        symbol,
        side,
        lotSize,
        entryPrice,
        slPrice: slPrice.trim() ? Number(slPrice) : null,
        tpPrice: tpPrice.trim() ? Number(tpPrice) : null,
      }),
    });
    const data = await res.json();
    if (!data?.ok) {
      setErrorMsg(data?.error ?? 'Trade rejected.');
      return;
    }
    await refresh();
  };

  const closeTrade = async (trade: TradeRow) => {
    await fetch('/api/vip-battle/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CLOSE_TRADE',
        battleId,
        userId,
        tradeId: trade.id,
        closePrice: entryPrice,
        realizedPnlInr: Number(trade.floating_pnl_inr ?? 0),
      }),
    });
    await refresh();
  };

  const me = useMemo(() => leaderboard.find((r) => r.userId === userId) ?? null, [leaderboard, userId]);
  const leader = leaderboard[0] ?? null;
  const gapToFirst = me && leader ? Math.max(0, leader.equityInr - me.equityInr) : 0;
  const isBreached = Boolean(me?.breached);

  const endsAtMs = battle?.ends_at ? Date.parse(String(battle.ends_at)) : 0;
  const fallbackSec = Number(battle?.remaining_seconds ?? battle?.duration_seconds ?? battle?.duration_sec ?? 0); const remSec = endsAtMs > 0 ? Math.max(0, Math.floor((endsAtMs - nowMs) / 1000)) : (battle?.status === 'LIVE' ? Math.max(0, fallbackSec) : 0);
  const clockText = `${String(Math.floor(remSec / 3600)).padStart(2, '0')}:${String(
    Math.floor((remSec % 3600) / 60)
  ).padStart(2, '0')}:${String(remSec % 60).padStart(2, '0')}`;

  if (!joined) {
    return (
      <div className="min-h-screen bg-[#07090f] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#0d111a] p-6 space-y-4">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
            <Flame className="h-4 w-4" /> VIP TRADER COCKPIT GATE
          </div>
          <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="Trader ID (e.g. BP001)" className="w-full rounded-xl border border-slate-700 bg-[#141b29] px-3 py-2 text-sm" />
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display Name" className="w-full rounded-xl border border-slate-700 bg-[#141b29] px-3 py-2 text-sm" />
          <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} placeholder="Enter Trader Pass" className="w-full rounded-xl border border-slate-700 bg-[#141b29] px-3 py-2 text-sm" />
          {errorMsg && <div className="text-xs text-rose-400">{errorMsg}</div>}
          <button type="button" onClick={() => void joinTrader()} className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-black text-slate-950">
            Enter Trader Cockpit
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-100 p-5 space-y-5">
      {/* Top Arena Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/25 bg-[#0d111a] p-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-amber-400">VIP Trader Cockpit</div>
          <div className="text-lg font-black text-white">{String(battle?.title ?? battleId)} · {userId}</div>
        </div>
        <div className="flex items-center gap-6 font-mono">
          <div>
            <div className="text-[11px] text-slate-400">EQUITY</div>
            <div className="text-xl font-black text-emerald-400">₹{Number(me?.equityInr ?? 0).toLocaleString('en-IN')}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">RANK / GAP</div>
            <div className="text-xl font-black text-white">#{me?.rank ?? '-'} <span className="text-xs text-amber-300">(-₹{gapToFirst.toLocaleString('en-IN')})</span></div>
          </div>
          <div className={`flex items-center gap-1.5 rounded-xl px-3 py-2 border ${remSec <= 60 ? 'border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
            <Clock className="h-4 w-4" />
            <span className="text-lg font-black">{clockText}</span>
          </div>
        </div>
      </div>

      {isBreached && (
        <div className="rounded-2xl border border-rose-500 bg-rose-950/60 p-4 flex items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-2 text-rose-200 font-bold text-sm">
            <ShieldAlert className="h-5 w-5 text-rose-400" />
            <span>ACCOUNT BREACHED — Trading is locked. Re-enter with Spectator Pass on the Spectator board to keep watching.</span>
          </div>
          <Lock className="h-4 w-4 text-rose-300" />
        </div>
      )}

      {errorMsg && <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">{errorMsg}</div>}

      <LiveMarketChart symbol={symbol} />

      {/* Ticket + Own Open Trades */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-bold text-amber-300">Execution Desk · <span className="font-mono text-emerald-400">{livePrice.toLocaleString('en-US')}</span></div>
            <button
              type="button"
              onClick={() => setOneClick((v) => !v)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border ${
                oneClick ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300' : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              1-Click: {oneClick ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
            {['XAUUSD', 'BTCUSDT', 'ETHUSDT', 'EURUSD'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSymbol(s)}
                className={`rounded px-2 py-0.5 ${symbol === s ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400"><span>Battle Leverage (Locked)</span><span className="text-amber-300 font-bold">{Number(battle?.leverage ?? 100)}x</span></div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <input value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="Symbol" className="rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2" />
            <input type="number" step="0.01" value={lotSize} onChange={(e) => setLotSize(Number(e.target.value))} placeholder="Lot" className="rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono" />
            <input type="number" step="0.1" value={entryPrice} onChange={(e) => setEntryPrice(Number(e.target.value))} placeholder="Price" className="rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono" />
            <input value={slPrice} onChange={(e) => setSlPrice(e.target.value)} placeholder="SL (180s grace)" className="rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono" />
            <input value={tpPrice} onChange={(e) => setTpPrice(e.target.value)} placeholder="TP" className="col-span-2 rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button disabled={isBreached} onClick={() => { if (!oneClick && !window.confirm('Confirm BUY ' + lotSize + ' ' + symbol + ' @ ' + entryPrice + '?')) return; void openTrade('BUY'); }} className="flex items-center justify-center gap-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-black text-slate-950 disabled:opacity-40">
              <TrendingUp className="h-4 w-4" /> BUY
            </button>
            <button disabled={isBreached} onClick={() => { if (!oneClick && !window.confirm('Confirm SELL ' + lotSize + ' ' + symbol + ' @ ' + entryPrice + '?')) return; void openTrade('SELL'); }} className="flex items-center justify-center gap-1 rounded-xl bg-rose-500 py-2.5 text-sm font-black text-white disabled:opacity-40">
              <TrendingDown className="h-4 w-4" /> SELL
            </button>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0d111a] p-4 space-y-2">
          <div className="text-sm font-bold text-white">My Trades (Other traders&apos; open trades are strictly hidden)</div>
          {trades.length === 0 ? (
            <div className="text-xs text-slate-400 py-4">No trades yet.</div>
          ) : (
            trades.map((t) => {
              const graceSec = t.sl_grace_deadline ? Math.max(0, Math.floor((Date.parse(t.sl_grace_deadline) - nowMs) / 1000)) : null;
              return (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#141b29] px-3 py-2 text-xs font-mono">
                  <span><strong className={t.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}>{t.side}</strong> {t.lot_size} {t.symbol} @ {t.entry_price}</span>
                  {t.status === 'OPEN' && graceSec !== null && t.sl_price == null && (
                    <span className={`px-2 py-0.5 rounded ${graceSec <= 30 ? 'bg-rose-500/20 text-rose-300 animate-pulse' : 'bg-amber-500/20 text-amber-300'}`}>
                      SL Grace: {graceSec}s
                    </span>
                  )}
                  <span className="text-slate-300">{t.status}</span>
                  {t.status === 'OPEN' && (
                    <button onClick={() => void closeTrade(t)} className="rounded-lg bg-slate-700 px-2.5 py-1 text-white hover:bg-slate-600">Close</button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
const BATTLE_UI_MAX_STRIKES = MAX_SL_STRIKES;
void computeBattleClock;
void BATTLE_UI_MAX_STRIKES;

const TRADER_DEFAULT_ORDER_MODE: OrderExecutionMode = 'MARKET';
void computeTradeRiskPreview;
void TRADER_DEFAULT_ORDER_MODE;
