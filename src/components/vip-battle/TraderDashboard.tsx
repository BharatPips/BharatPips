"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LightweightTradingChart from "@/components/LightweightTradingChart";
import { MARKET_SYMBOLS, fetchHistoricalCandles, calcPositionPnl, type TimeframeKey, type CandleBar } from "@/data/marketFeed";
import { computeTradeMargin, DEFAULT_USD_INR } from "@/lib/tradingEngine";
import { isRuleEnabled, getRuleValue } from "@/lib/vip-battle/rules";
import type { VipBattleRow } from "./types";
import { ChatPanel } from "./ChatPanel";

interface Props {
  battle: VipBattleRow;
  userId: string;
  nickname: string;
}

const SYNTHETIC = ["XAUUSD", "EURUSD", "GBPUSD", "US30"];

function specFor(symbol: string) {
  return (
    MARKET_SYMBOLS.find((s) => s.symbol === symbol) ||
    MARKET_SYMBOLS.find((s) => s.symbol === (symbol === "BTCUSD" ? "BTCUSDT" : symbol === "ETHUSD" ? "ETHUSDT" : symbol)) ||
    MARKET_SYMBOLS[0]
  );
}

function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function TraderDashboard({ battle, userId, nickname }: Props) {
  const accountKey = `vip:${battle.id}:${userId}`;
  const symbols = battle.allowed_symbols?.length ? battle.allowed_symbols : ["BTCUSDT", "ETHUSDT", "XAUUSD"];
  const [symbol, setSymbol] = useState(symbols[0] || "BTCUSDT");
  const [tf, setTf] = useState<TimeframeKey>("1m");
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [livePrice, setLivePrice] = useState<number>(0);
  const [prices, setPrices] = useState<Record<string, number>>({});

  const [balance, setBalance] = useState<number>(Number(battle.starting_capital_inr) || 100000);
  const [realizedPnlInr, setRealizedPnlInr] = useState<number>(0);
  const [openTrades, setOpenTrades] = useState<any[]>([]);
  const [closedTrades, setClosedTrades] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [lot, setLot] = useState<number>(0.1);
  const [slInput, setSlInput] = useState<string>("");
  const [tpInput, setTpInput] = useState<string>("");
  const [busy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [tick, setTick] = useState(0);

  const syncTimer = useRef<number | null>(null);
  const anchorRef = useRef<number>(0);

  const spec = useMemo(() => specFor(symbol), [symbol]);
  const leverage = Number(battle.leverage) || 100;

  // Load saved account
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/trades?accountKey=${encodeURIComponent(accountKey)}`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        const st = data?.state;
        if (st) {
          if (Number.isFinite(Number(st.balance))) setBalance(Number(st.balance));
          if (Number.isFinite(Number(st.realizedPnlInr))) setRealizedPnlInr(Number(st.realizedPnlInr));
          if (Array.isArray(st.openTrades)) setOpenTrades(st.openTrades);
          if (Array.isArray(st.closedTrades)) setClosedTrades(st.closedTrades);
        }
      } catch {}
      setLoaded(true);
    })();
  }, [accountKey]);

  // Candles + live price (race-safe)
  useEffect(() => {
    let alive = true;
    const mySymbol = symbol;
    setCandles([]);
    setLivePrice(0);
    anchorRef.current = 0;

    (async () => {
      const c = await fetchHistoricalCandles(mySymbol, tf, 500);
      if (!alive) return;
      setCandles(c);
      const last = c[c.length - 1];
      if (last) {
        anchorRef.current = last.close;
        setLivePrice(last.close);
        setPrices((p) => ({ ...p, [mySymbol]: last.close }));
      }
    })();

    const t = setInterval(async () => {
      const c = await fetchHistoricalCandles(mySymbol, tf, 100);
      if (!alive) return;
      const last = c[c.length - 1];
      if (last) {
        anchorRef.current = last.close;
        if (!SYNTHETIC.includes(mySymbol)) {
          setLivePrice(last.close);
          setPrices((p) => ({ ...p, [mySymbol]: last.close }));
        }
      }
    }, 2000);

    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [symbol, tf]);

  // 1s tick: timer + synthetic smooth live price
  useEffect(() => {
    const t = setInterval(() => {
      setTick((x) => x + 1);
      if (SYNTHETIC.includes(symbol) && anchorRef.current > 0) {
        const now = Date.now();
        const wave =
          Math.sin(now / 4500 + symbol.length * 1.7) * 0.00035 +
          Math.sin(now / 1700) * 0.00015;
        const next = Number((anchorRef.current * (1 + wave)).toFixed(spec.pipSize < 0.01 ? 4 : 2));
        setLivePrice(next);
        setPrices((p) => ({ ...p, [symbol]: next }));
      }
    }, 1000);
    return () => clearInterval(t);
  }, [symbol, spec.pipSize]);

  // Remaining timer
  const remainingSec = useMemo(() => {
    const now = Date.now();
    if (battle.status === "LIVE" && battle.ends_at) {
      return Math.max(0, Math.floor((new Date(battle.ends_at).getTime() - now) / 1000));
    }
    if (battle.status === "PAUSED" && battle.paused_remaining_sec != null) {
      return Number(battle.paused_remaining_sec) || 0;
    }
    if (battle.status === "LOBBY") return Number(battle.duration_seconds) || 0;
    return 0;
  }, [battle.status, battle.ends_at, battle.paused_remaining_sec, battle.duration_seconds, tick]);

  // Auto close SL/TP
  useEffect(() => {
    if (!livePrice || openTrades.length === 0) return;
    const toClose: any[] = [];
    for (const t of openTrades) {
      const px = prices[t.symbol] || livePrice;
      if (t.sl && t.sl > 0) {
        if (t.side === "BUY" && px <= t.sl) toClose.push({ ...t, exitPrice: t.sl, reason: "SL" });
        if (t.side === "SELL" && px >= t.sl) toClose.push({ ...t, exitPrice: t.sl, reason: "SL" });
      }
      if (t.tp && t.tp > 0) {
        if (t.side === "BUY" && px >= t.tp) toClose.push({ ...t, exitPrice: t.tp, reason: "TP" });
        if (t.side === "SELL" && px <= t.tp) toClose.push({ ...t, exitPrice: t.tp, reason: "TP" });
      }
    }
    if (toClose.length > 0) {
      const ids = new Set(toClose.map((x) => x.id));
      const remaining = openTrades.filter((t) => !ids.has(t.id));
      let newBal = balance;
      let newRealized = realizedPnlInr;
      const newClosed = [...closedTrades];
      for (const t of toClose) {
        const sp = specFor(t.symbol);
        const pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), Number(t.exitPrice), sp.contractSize, Number(t.swap || 0));
        const pnlInr = Number((pnlUsd * DEFAULT_USD_INR).toFixed(2));
        newBal = Number((newBal + pnlInr).toFixed(2));
        newRealized = Number((newRealized + pnlInr).toFixed(2));
        newClosed.unshift({
          ...t,
          exitPrice: Number(t.exitPrice),
          realizedPnlUsd: pnlUsd,
          realizedPnlInr: pnlInr,
          closedAt: new Date().toISOString(),
          reason: t.reason || "AUTO",
        });
      }
      setOpenTrades(remaining);
      setClosedTrades(newClosed);
      setBalance(newBal);
      setRealizedPnlInr(newRealized);
      setMsg(`Auto-closed ${toClose.length} trade(s) on SL/TP`);
    }
  }, [livePrice, prices, openTrades, balance, realizedPnlInr, closedTrades]);

  const account = useMemo(() => {
    const usedMargin = openTrades.reduce((acc, t) => acc + Number(t.requiredMargin || 0), 0);
    const floatingPnlInr = openTrades.reduce((acc, t) => {
      const px = prices[t.symbol] || t.entryPrice;
      const sp = specFor(t.symbol);
      const pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
      return acc + pnlUsd * DEFAULT_USD_INR;
    }, 0);
    const equity = Number((balance + floatingPnlInr).toFixed(2));
    const freeMargin = Number((equity - usedMargin).toFixed(2));
    return { usedMargin: Number(usedMargin.toFixed(2)), floatingPnlInr: Number(floatingPnlInr.toFixed(2)), equity, freeMargin };
  }, [balance, openTrades, prices]);

  // Sync to /api/trades
  const syncNow = useCallback(async () => {
    try {
      await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountKey,
          accountLabel: `VIP: ${battle.title}`,
          competitionLabel: battle.title,
          balance,
          realizedPnlInr,
          openTrades,
          closedTrades,
          equity: account.equity,
          floatingPnlInr: account.floatingPnlInr,
          usedMargin: account.usedMargin,
          prices,
          usdInrRate: DEFAULT_USD_INR,
        }),
      });
    } catch {}
  }, [accountKey, battle.title, balance, realizedPnlInr, openTrades, closedTrades, account, prices]);

  useEffect(() => {
    if (!loaded) return;
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    syncTimer.current = window.setTimeout(() => { void syncNow(); }, 300);
  }, [loaded, syncNow]);

  const canTrade = battle.status === "LIVE";

  function placeOrder() {
    if (!canTrade) { setMsg("Battle LIVE nahi hai — trading disabled."); return; }
    if (!livePrice || livePrice <= 0) { setMsg("Price load ho raha hai..."); return; }
    const l = Number(lot);
    if (!Number.isFinite(l) || l <= 0) { setMsg("Lot valid nahi hai."); return; }

    const rules = battle.rules_json || {};
    if (isRuleEnabled(rules as any, "maxLotSize")) {
      const maxL = getRuleValue(rules as any, "maxLotSize");
      if (maxL > 0 && l > maxL) { setMsg(`Max lot ${maxL} cross.`); return; }
    }
    if (isRuleEnabled(rules as any, "mandatorySl") && !slInput.trim()) { setMsg("SL zaroori hai."); return; }
    if (isRuleEnabled(rules as any, "mandatoryTp") && !tpInput.trim()) { setMsg("TP zaroori hai."); return; }
    if (isRuleEnabled(rules as any, "maxOpenPositions")) {
      const maxPos = getRuleValue(rules as any, "maxOpenPositions");
      if (maxPos > 0 && openTrades.length >= maxPos) { setMsg(`Max open positions ${maxPos}.`); return; }
    }

    const sl = slInput.trim() ? Number(slInput) : null;
    const tp = tpInput.trim() ? Number(tpInput) : null;

    // Real broker: margin = notional / leverage; convert USD -> INR
    const marginUsd = computeTradeMargin(livePrice, l, leverage, spec.contractSize);
    const requiredMargin = Number((marginUsd * DEFAULT_USD_INR).toFixed(2));
    if (requiredMargin > account.freeMargin) {
      setMsg(`Free margin kam hai. Required: Rs.${requiredMargin}`);
      return;
    }

    const newTrade = {
      id: `vip-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      symbol,
      side,
      lotSize: l,
      entryPrice: livePrice,
      leverage,
      swap: 0,
      requiredMargin,
      sl,
      tp,
      openedAt: new Date().toISOString(),
    };
    setOpenTrades((prev) => [newTrade, ...prev]);
    setMsg(`${side} ${l} lot @ ${livePrice}`);
    setSlInput("");
    setTpInput("");
  }

  function closeTrade(id: string) {
    const t = openTrades.find((x) => x.id === id);
    if (!t) return;
    const px = prices[t.symbol] || livePrice || t.entryPrice;
    const sp = specFor(t.symbol);
    const pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
    const pnlInr = Number((pnlUsd * DEFAULT_USD_INR).toFixed(2));
    setOpenTrades((prev) => prev.filter((x) => x.id !== id));
    setBalance((b) => Number((b + pnlInr).toFixed(2)));
    setRealizedPnlInr((r) => Number((r + pnlInr).toFixed(2)));
    setClosedTrades((prev) => [{
      ...t,
      exitPrice: px,
      realizedPnlUsd: pnlUsd,
      realizedPnlInr: pnlInr,
      closedAt: new Date().toISOString(),
      reason: "MANUAL",
    }, ...prev]);
    setMsg(`Closed: PnL Rs.${pnlInr}`);
  }

  const chartPositions = openTrades.map((t) => ({
    id: t.id, side: t.side, entryPrice: t.entryPrice, price: prices[t.symbol] || livePrice, lot: t.lotSize,
  }));

  const marginPreview = Number((computeTradeMargin(livePrice || 0, lot || 0, leverage, spec.contractSize) * DEFAULT_USD_INR).toFixed(2));

  return (
    <div className="space-y-3 text-xs">
      {/* Top stats */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Balance</div>
          <div className="font-bold text-white">Rs.{balance.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Equity</div>
          <div className="font-bold text-emerald-400">Rs.{account.equity.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Floating PnL</div>
          <div className={account.floatingPnlInr >= 0 ? "font-bold text-emerald-400" : "font-bold text-rose-400"}>Rs.{account.floatingPnlInr}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Used Margin</div>
          <div className="font-bold text-amber-300">Rs.{account.usedMargin}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Free Margin</div>
          <div className="font-bold text-sky-300">Rs.{account.freeMargin}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Time Left</div>
          <div className="font-bold text-white font-mono">{fmtTime(remainingSec)}</div>
        </div>
      </div>

      {/* Symbol + TF */}
      <div className="flex flex-wrap items-center gap-2">
        {symbols.map((s) => (
          <button key={s} type="button" onClick={() => setSymbol(s)}
            className={symbol === s ? "rounded-lg bg-amber-400 px-2.5 py-1 font-bold text-slate-950" : "rounded-lg bg-slate-900 px-2.5 py-1 text-slate-300"}>
            {s}
          </button>
        ))}
        <span className="mx-1 text-slate-600">|</span>
        {(["1m", "5m", "15m", "1h"] as TimeframeKey[]).map((t) => (
          <button key={t} type="button" onClick={() => setTf(t)}
            className={tf === t ? "rounded-lg bg-slate-700 px-2 py-1 text-white" : "rounded-lg bg-slate-900 px-2 py-1 text-slate-400"}>
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Chart + positions */}
        <div className="lg:col-span-2 space-y-2">
          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-2">
            <LightweightTradingChart
              candles={candles}
              livePrice={livePrice}
              symbol={symbol}
              timeframe={tf}
              height={320}
              slPrice={slInput ? Number(slInput) : null}
              tpPrice={tpInput ? Number(tpInput) : null}
              positions={chartPositions}
            />
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-3">
            <div className="font-bold text-amber-300 mb-2">Open Positions ({openTrades.length})</div>
            {openTrades.length === 0 ? <div className="text-slate-500">Koi open trade nahi.</div> : (
              <div className="space-y-1">
                {openTrades.map((t) => {
                  const px = prices[t.symbol] || livePrice || t.entryPrice;
                  const sp = specFor(t.symbol);
                  const pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, 0);
                  const pnlInr = Number((pnlUsd * DEFAULT_USD_INR).toFixed(2));
                  return (
                    <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">
                      <span>
                        <span className={t.side === "BUY" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>{t.side}</span>{" "}
                        <span className="text-white">{t.symbol}</span>{" "}
                        <span className="text-slate-400">{t.lotSize} lot @ {t.entryPrice}</span>{" "}
                        {t.sl ? <span className="text-rose-300">SL:{t.sl}</span> : null}{" "}
                        {t.tp ? <span className="text-emerald-300">TP:{t.tp}</span> : null}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={pnlInr >= 0 ? "text-emerald-400" : "text-rose-400"}>PnL: Rs.{pnlInr}</span>
                        <button type="button" onClick={() => closeTrade(t.id)} className="rounded bg-rose-600 px-2 py-0.5 text-white">Close</button>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-3">
            <button type="button" onClick={() => setShowHistory((v) => !v)} className="font-bold text-amber-300">
              {showHistory ? "Hide" : "Show"} Trade History ({closedTrades.length})
            </button>
            {showHistory && (
              <div className="mt-2 space-y-1">
                {closedTrades.length === 0 ? <div className="text-slate-500">Koi closed trade nahi.</div> : closedTrades.slice(0, 50).map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
                    <span>
                      <span className={t.side === "BUY" ? "text-emerald-400" : "text-rose-400"}>{t.side}</span>{" "}
                      {t.symbol} {t.lotSize} @ {t.entryPrice} → {t.exitPrice} <span className="text-slate-500">({t.reason})</span>
                    </span>
                    <span className={Number(t.realizedPnlInr) >= 0 ? "text-emerald-400" : "text-rose-400"}>Rs.{t.realizedPnlInr}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Trade panel + chat */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-3 space-y-2">
            <div className="font-bold text-amber-300">Place Order — Leverage {leverage}x</div>

            {!canTrade && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-rose-300">
                {battle.status === "LOBBY" ? "Waiting for admin to START battle." : `Trading disabled — status: ${battle.status}`}
              </div>
            )}
            {msg && <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-amber-200">{msg}</div>}

            <div className="flex gap-2">
              <button type="button" onClick={() => setSide("BUY")}
                className={side === "BUY" ? "flex-1 rounded-lg bg-emerald-400 px-3 py-2 font-extrabold text-slate-950" : "flex-1 rounded-lg bg-slate-900 px-3 py-2 text-slate-300"}>BUY</button>
              <button type="button" onClick={() => setSide("SELL")}
                className={side === "SELL" ? "flex-1 rounded-lg bg-rose-500 px-3 py-2 font-extrabold text-white" : "flex-1 rounded-lg bg-slate-900 px-3 py-2 text-slate-300"}>SELL</button>
            </div>

            <label className="block space-y-1">
              <span className="text-slate-400">Lot Size</span>
              <input type="number" step="0.01" min="0.01" value={lot} onChange={(e) => setLot(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-slate-400">SL</span>
                <input value={slInput} onChange={(e) => setSlInput(e.target.value)} placeholder="optional"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2 py-1.5 text-white" />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">TP</span>
                <input value={tpInput} onChange={(e) => setTpInput(e.target.value)} placeholder="optional"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2 py-1.5 text-white" />
              </label>
            </div>

            <div className="text-[11px] text-slate-400 space-y-0.5">
              <div>Live: <span className="text-white font-mono">{livePrice}</span></div>
              <div>Notional: <span className="text-white font-mono">${( (livePrice||0) * (lot||0) * spec.contractSize ).toFixed(2)}</span></div>
              <div>Margin ({leverage}x): <span className="text-amber-300">Rs.{marginPreview}</span></div>
              <div className="text-[10px] text-slate-500">PnL = price move × lot × contract size (real broker rule)</div>
            </div>

            <button type="button" disabled={busy || !canTrade} onClick={placeOrder}
              className="w-full rounded-xl bg-amber-400 px-4 py-2 font-extrabold text-slate-950 disabled:opacity-50">
              Place {side} Order
            </button>
          </div>

          <ChatPanel battleId={battle.id} userId={userId} nickname={nickname} />
        </div>
      </div>
    </div>
  );
}
