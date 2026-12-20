"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  canOpenTrade,
  computeAccountRisk,
  computeTradeMargin,
  computeTradePnlUsd,
  DEFAULT_USD_INR,
  formatInr,
  type OpenTrade,
} from "@/lib/tradingEngine";

export interface ClosedTradeRecord extends OpenTrade {
  exitPrice: number;
  realizedPnlUsd: number;
  realizedPnlInr: number;
  closedAt: string;
  reason: "MANUAL" | "SL" | "TP" | "STOP_OUT";
}

interface Props {
  accountLabel?: string;
  competitionLabel?: string;
  balance: number;
  leverage: number;
  usdInrRate?: number;
  symbols?: string[];
  initialOpenTrades?: OpenTrade[];
  initialClosedTrades?: ClosedTradeRecord[];
  onTradesChange?: (open: OpenTrade[], closed: ClosedTradeRecord[]) => void;
  onBalanceChange?: (nextBalance: number) => void;
  onNotify?: (msg: string, type?: "ok" | "err") => void;
}

const SYMBOL_BASE: Record<string, number> = {
  BTCUSDT: 46559.49,
  ETHUSDT: 2480.0,
  SOLUSDT: 148.0,
  BNBUSDT: 612.0,
};

export function LiveInrChartTerminal({
  accountLabel = "ACC-BAT-40203-BP001 • BULLSEDGE (Active)",
  competitionLabel = "Battle (1/2)",
  balance,
  leverage,
  usdInrRate = DEFAULT_USD_INR,
  symbols = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT"],
  initialOpenTrades = [],
  initialClosedTrades = [],
  onTradesChange,
  onBalanceChange,
  onNotify,
}: Props) {
  const [symbol, setSymbol] = useState(symbols[0] || "BTCUSDT");
  const [lotSize, setLotSize] = useState("0.1");
  const [slInput, setSlInput] = useState("");
  const [tpInput, setTpInput] = useState("");
  const [tab, setTab] = useState<"RUNNING" | "CLOSED">("RUNNING");

  const [prices, setPrices] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = { ...SYMBOL_BASE };
    for (const s of symbols) {
      if (!map[s]) map[s] = 100;
    }
    return map;
  });

  const [openTrades, setOpenTrades] = useState<OpenTrade[]>(initialOpenTrades);
  const [closedTrades, setClosedTrades] = useState<ClosedTradeRecord[]>(initialClosedTrades);
  const [slMap, setSlMap] = useState<Record<string, number>>({});
  const [tpMap, setTpMap] = useState<Record<string, number>>({});

  // Latest refs for zero-delay tick & close loops
  const pricesRef = useRef(prices);
  pricesRef.current = prices;
  const openRef = useRef(openTrades);
  openRef.current = openTrades;
  const closedRef = useRef(closedTrades);
  closedRef.current = closedTrades;
  const balanceRef = useRef(balance);
  balanceRef.current = balance;
  const pendingTickRef = useRef<Record<string, number>>({});
  const rafRef = useRef<number | null>(null);

  // Fast batched tick feed (WebSocket if available, ultra-light fallback)
  useEffect(() => {
    let ws: WebSocket | null = null;
    const streams = symbols.map((s) => `${s.toLowerCase()}@trade`).join("/");

    const flush = () => {
      rafRef.current = null;
      const updates = pendingTickRef.current;
      pendingTickRef.current = {};
      if (Object.keys(updates).length === 0) return;
      setPrices((prev) => ({ ...prev, ...updates }));
    };

    const schedule = (sym: string, px: number) => {
      if (!Number.isFinite(px) || px <= 0) return;
      pendingTickRef.current[sym] = px;
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(flush);
      }
    };

    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${streams}`);
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          const sym = String(parsed?.data?.s || "").toUpperCase();
          const px = Number(parsed?.data?.p);
          if (sym && px > 0) schedule(sym, px);
        } catch {}
      };
    } catch {}

    const timer = window.setInterval(() => {
      for (const sym of symbols) {
        const cur = pricesRef.current[sym] || SYMBOL_BASE[sym] || 100;
        const jitter = (Math.random() - 0.5) * cur * 0.0006;
        schedule(sym, Number(Math.max(0.01, cur + jitter).toFixed(2)));
      }
    }, 650);

    return () => {
      window.clearInterval(timer);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (ws) ws.close();
    };
  }, [symbols]);

  const activePrice = prices[symbol] || SYMBOL_BASE[symbol] || 100;
  const spread = Math.max(0.05, Number((activePrice * 0.0003).toFixed(2)));
  const askPrice = Number((activePrice + spread).toFixed(2));
  const bidPrice = activePrice;

  const numericLot = Math.max(0, Number(lotSize) || 0);
  const safeLeverage = Math.max(1, Number(leverage) || 1);
  const requiredMarginInr = useMemo(
    () => computeTradeMargin(askPrice * usdInrRate, numericLot, safeLeverage),
    [askPrice, numericLot, safeLeverage, usdInrRate]
  );

  const risk = useMemo(
    () =>
      computeAccountRisk({
        balance,
        openTrades,
        currentPrices: prices,
        usdInrRate,
      }),
    [balance, openTrades, prices, usdInrRate]
  );

  function commitTrades(nextOpen: OpenTrade[], nextClosed: ClosedTradeRecord[], nextBal: number) {
    setOpenTrades(nextOpen);
    setClosedTrades(nextClosed);
    onTradesChange?.(nextOpen, nextClosed);
    onBalanceChange?.(nextBal);
  }

  function closeTradeById(tradeId: string, reason: ClosedTradeRecord["reason"] = "MANUAL") {
    const currentOpen = openRef.current;
    const target = currentOpen.find((t) => t.id === tradeId);
    if (!target) return;

    const exitPx = pricesRef.current[target.symbol] ?? target.entryPrice;
    const pnlUsd = computeTradePnlUsd(target, exitPx);
    const pnlInr = Number((pnlUsd * usdInrRate).toFixed(2));
    const nextBalance = Number((balanceRef.current + pnlInr).toFixed(2));

    const record: ClosedTradeRecord = {
      ...target,
      exitPrice: exitPx,
      realizedPnlUsd: pnlUsd,
      realizedPnlInr: pnlInr,
      closedAt: new Date().toISOString(),
      reason,
    };

    const nextOpen = currentOpen.filter((t) => t.id !== tradeId);
    const nextClosed = [record, ...closedRef.current];
    commitTrades(nextOpen, nextClosed, nextBalance);
    onNotify?.(
      `${target.side} ${target.lotSize} ${target.symbol} closed (${formatInr(pnlInr)})`,
      pnlInr >= 0 ? "ok" : "err"
    );
  }

  // SL / TP & 20% Stop-Out guard
  useEffect(() => {
    for (const t of openTrades) {
      const px = prices[t.symbol];
      if (!px) continue;
      const sl = slMap[t.id];
      const tp = tpMap[t.id];
      if (t.side === "BUY") {
        if (sl && px <= sl) { closeTradeById(t.id, "SL"); return; }
        if (tp && px >= tp) { closeTradeById(t.id, "TP"); return; }
      } else {
        if (sl && px >= sl) { closeTradeById(t.id, "SL"); return; }
        if (tp && px <= tp) { closeTradeById(t.id, "TP"); return; }
      }
    }
    if (risk.usedMargin > 0 && risk.equity <= risk.usedMargin * 0.2) {
      const first = openTrades[0];
      if (first) closeTradeById(first.id, "STOP_OUT");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prices, slMap, tpMap, openTrades.length, risk.equity, risk.usedMargin]);

  function handleOpen(side: "BUY" | "SELL") {
    if (numericLot <= 0) {
      onNotify?.("Valid lot size daalein", "err");
      return;
    }
    const entryPx = side === "BUY" ? askPrice : bidPrice;
    const lockedMarginInr = computeTradeMargin(entryPx * usdInrRate, numericLot, safeLeverage);
    const gate = canOpenTrade({ freeMargin: risk.freeMargin, requiredMargin: lockedMarginInr });

    if (!gate.ok) {
      onNotify?.(gate.reason || "Insufficient Free Margin", "err");
      return;
    }

    const id = `TRD_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newTrade: OpenTrade = {
      id,
      symbol,
      side,
      lotSize: numericLot,
      entryPrice: entryPx,
      leverage: safeLeverage,
      swap: -0.18,
      requiredMargin: lockedMarginInr,
    };

    const slVal = Number(slInput);
    const tpVal = Number(tpInput);
    if (Number.isFinite(slVal) && slVal > 0) setSlMap((p) => ({ ...p, [id]: slVal }));
    if (Number.isFinite(tpVal) && tpVal > 0) setTpMap((p) => ({ ...p, [id]: tpVal }));

    const nextOpen = [newTrade, ...openRef.current];
    commitTrades(nextOpen, closedRef.current, balanceRef.current);
    onNotify?.(`${side} ${numericLot} ${symbol} @ ${entryPx.toFixed(2)} (Locked ${formatInr(lockedMarginInr)})`);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-4 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-emerald-300 font-semibold">
            {competitionLabel}
          </span>
          <span className="text-slate-300">{accountLabel}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span>Bal: <strong className="text-white">{formatInr(balance)}</strong></span>
          <span>Used: <strong className="text-amber-300">{formatInr(risk.usedMargin)}</strong></span>
          <span>Free: <strong className="text-sky-300">{formatInr(risk.freeMargin)}</strong></span>
          <span>Eq: <strong className="text-white">{formatInr(risk.equity)}</strong></span>
          <span>
            Live P&amp;L:{" "}
            <strong className={risk.floatingPnlInr >= 0 ? "text-emerald-400" : "text-rose-400"}>
              {risk.floatingPnlInr >= 0 ? `+${formatInr(risk.floatingPnlInr)}` : formatInr(risk.floatingPnlInr)}
            </strong>
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {symbols.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSymbol(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-mono font-semibold ${
                  symbol === s
                    ? "bg-emerald-500 text-slate-950"
                    : "border border-slate-700 bg-slate-950 text-slate-300"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="text-xs font-mono text-slate-300">
            Live: <strong className="text-emerald-400">${activePrice.toFixed(2)}</strong>{" "}
            <span className="text-slate-500">(₹{usdInrRate}/$)</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-5 items-end">
          <label className="space-y-1 text-xs text-slate-400">
            <span>Lot Size</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={lotSize}
              onChange={(e) => setLotSize(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
            />
          </label>
          <label className="space-y-1 text-xs text-slate-400">
            <span>Stop Loss (SL)</span>
            <input
              type="number"
              step="0.01"
              value={slInput}
              onChange={(e) => setSlInput(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
            />
          </label>
          <label className="space-y-1 text-xs text-slate-400">
            <span>Take Profit (TP)</span>
            <input
              type="number"
              step="0.01"
              value={tpInput}
              onChange={(e) => setTpInput(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
            />
          </label>
          <button
            type="button"
            onClick={() => handleOpen("BUY")}
            className="rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-mono font-bold text-slate-950 hover:bg-emerald-400"
          >
            BUY (Ask) {askPrice.toFixed(2)}
          </button>
          <button
            type="button"
            onClick={() => handleOpen("SELL")}
            className="rounded-xl bg-rose-500 px-3 py-2.5 text-xs font-mono font-bold text-white hover:bg-rose-400"
          >
            SELL (Bid) {bidPrice.toFixed(2)}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between text-xs font-mono text-slate-400">
          <span>
            Required Margin ({safeLeverage}x):{" "}
            <strong className="text-amber-300">{formatInr(requiredMarginInr)}</strong>
          </span>
          <span>
            Swap est.: <strong className="text-slate-200">{formatInr(-0.18 * usdInrRate)}</strong>
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Trade History</h3>
          <div className="flex gap-1.5 text-xs font-mono">
            <button
              type="button"
              onClick={() => setTab("RUNNING")}
              className={`rounded-lg px-3 py-1 ${
                tab === "RUNNING" ? "bg-emerald-500 text-slate-950 font-bold" : "bg-slate-900 text-slate-300"
              }`}
            >
              Running ({openTrades.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("CLOSED")}
              className={`rounded-lg px-3 py-1 ${
                tab === "CLOSED" ? "bg-slate-700 text-white font-bold" : "bg-slate-900 text-slate-300"
              }`}
            >
              Closed ({closedTrades.length})
            </button>
          </div>
        </div>

        {tab === "RUNNING" ? (
          openTrades.length === 0 ? (
            <p className="text-xs text-slate-400">No running positions.</p>
          ) : (
            <div className="space-y-2">
              {openTrades.map((t) => {
                const px = prices[t.symbol] ?? t.entryPrice;
                const pnlInr = Number((computeTradePnlUsd(t, px) * usdInrRate).toFixed(2));
                return (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs font-mono"
                  >
                    <div>
                      <span className={t.side === "BUY" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                        {t.side}
                      </span>{" "}
                      {t.lotSize} lot {t.symbol} @ {t.entryPrice.toFixed(2)} • Locked {formatInr(t.requiredMargin)}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={pnlInr >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                        {pnlInr >= 0 ? `+${formatInr(pnlInr)}` : formatInr(pnlInr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => closeTradeById(t.id, "MANUAL")}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : closedTrades.length === 0 ? (
          <p className="text-xs text-slate-400">No closed positions.</p>
        ) : (
          <div className="space-y-2">
            {closedTrades.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs font-mono"
              >
                <div>
                  {t.side} {t.lotSize} lot {t.symbol} @ {t.entryPrice.toFixed(2)} → {t.exitPrice.toFixed(2)} ({t.reason})
                </div>
                <span className={t.realizedPnlInr >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                  {t.realizedPnlInr >= 0 ? `+${formatInr(t.realizedPnlInr)}` : formatInr(t.realizedPnlInr)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
