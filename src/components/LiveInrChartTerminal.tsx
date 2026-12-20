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

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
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

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;
type Timeframe = (typeof TIMEFRAMES)[number];

const TF_MS: Record<Timeframe, number> = {
  "1m": 60_000,
  "5m": 300_000,
  "15m": 900_000,
  "1h": 3_600_000,
  "4h": 14_400_000,
  "1d": 86_400_000,
};

function buildSeedCandles(basePrice: number, tf: Timeframe, count = 90): Candle[] {
  const step = TF_MS[tf];
  const now = Math.floor(Date.now() / step) * step;
  let price = basePrice * 0.985;
  const out: Candle[] = [];

  for (let i = count; i >= 1; i--) {
    const t = now - i * step;
    const drift = (Math.sin(i * 0.27) * 0.0022 + (Math.random() - 0.49) * 0.0045) * price;
    const open = price;
    const close = Math.max(0.05, open + drift);
    const wickUp = Math.random() * price * 0.0032;
    const wickDown = Math.random() * price * 0.0032;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.01, Math.min(open, close) - wickDown);
    const volume = Number((120 + Math.random() * 880).toFixed(1));
    out.push({
      time: t,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume,
    });
    price = close;
  }
  return out;
}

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
  const [timeframe, setTimeframe] = useState<Timeframe>("15m");
  const [lotSize, setLotSize] = useState("0.1");
  const [slInput, setSlInput] = useState("");
  const [tpInput, setTpInput] = useState("");
  const [tab, setTab] = useState<"RUNNING" | "CLOSED">("RUNNING");
  const [visibleBars, setVisibleBars] = useState(65);
  const [panOffset, setPanOffset] = useState(0);
  const [crosshair, setCrosshair] = useState<{ x: number; y: number; price: number; label: string } | null>(null);

  const [prices, setPrices] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = { ...SYMBOL_BASE };
    for (const s of symbols) if (!map[s]) map[s] = 100;
    return map;
  });

  const [candlesByKey, setCandlesByKey] = useState<Record<string, Candle[]>>({});
  const [openTrades, setOpenTrades] = useState<OpenTrade[]>(initialOpenTrades);
  const [closedTrades, setClosedTrades] = useState<ClosedTradeRecord[]>(initialClosedTrades);
  const [slMap, setSlMap] = useState<Record<string, number>>({});
  const [tpMap, setTpMap] = useState<Record<string, number>>({});

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startPan: number }>({
    active: false,
    startX: 0,
    startPan: 0,
  });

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

  const chartKey = `${symbol}_${timeframe}`;

  // Seed candles + Binance klines if available
  useEffect(() => {
    let cancelled = false;
    const base = SYMBOL_BASE[symbol] || pricesRef.current[symbol] || 100;
    setCandlesByKey((prev) => {
      if (prev[chartKey]?.length) return prev;
      return { ...prev, [chartKey]: buildSeedCandles(base, timeframe, 120) };
    });

    (async () => {
      try {
        const res = await fetch(
          `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${timeframe}&limit=120`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const rows = await res.json();
        if (!Array.isArray(rows) || cancelled) return;
        const mapped: Candle[] = rows.map((r: any[]) => ({
          time: Number(r[0]),
          open: Number(r[1]),
          high: Number(r[2]),
          low: Number(r[3]),
          close: Number(r[4]),
          volume: Number(r[5]),
        }));
        if (mapped.length > 10) {
          setCandlesByKey((prev) => ({ ...prev, [chartKey]: mapped }));
          const lastPx = mapped[mapped.length - 1].close;
          setPrices((prev) => ({ ...prev, [symbol]: lastPx }));
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [symbol, timeframe, chartKey]);

  // Zero-delay batched live ticks + candle updates
  useEffect(() => {
    let ws: WebSocket | null = null;
    const streams = symbols.map((s) => `${s.toLowerCase()}@trade`).join("/");

    const applyTicks = (updates: Record<string, number>) => {
      setPrices((prev) => ({ ...prev, ...updates }));
      setCandlesByKey((prev) => {
        const next = { ...prev };
        for (const [sym, px] of Object.entries(updates)) {
          const key = `${sym}_${timeframe}`;
          const list = next[key];
          if (!list || list.length === 0) continue;
          const step = TF_MS[timeframe];
          const bucket = Math.floor(Date.now() / step) * step;
          const copy = list.slice();
          const last = copy[copy.length - 1];
          if (last.time === bucket) {
            copy[copy.length - 1] = {
              ...last,
              close: px,
              high: Math.max(last.high, px),
              low: Math.min(last.low, px),
              volume: Number((last.volume + 0.4).toFixed(1)),
            };
          } else {
            copy.push({
              time: bucket,
              open: last.close,
              high: Math.max(last.close, px),
              low: Math.min(last.close, px),
              close: px,
              volume: 1.2,
            });
            if (copy.length > 240) copy.shift();
          }
          next[key] = copy;
        }
        return next;
      });
    };

    const flush = () => {
      rafRef.current = null;
      const updates = pendingTickRef.current;
      pendingTickRef.current = {};
      if (Object.keys(updates).length > 0) applyTicks(updates);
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
      const batch: Record<string, number> = {};
      for (const sym of symbols) {
        const cur = pricesRef.current[sym] || SYMBOL_BASE[sym] || 100;
        const jitter = (Math.random() - 0.5) * cur * 0.0005;
        batch[sym] = Number(Math.max(0.01, cur + jitter).toFixed(2));
      }
      applyTicks(batch);
    }, 650);

    return () => {
      window.clearInterval(timer);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (ws) ws.close();
    };
  }, [symbols, timeframe]);

  const candles = candlesByKey[chartKey] || [];
  const activePrice = prices[symbol] || SYMBOL_BASE[symbol] || 100;
  const spread = Math.max(0.05, Number((activePrice * 0.0003).toFixed(2)));
  const askPrice = Number((activePrice + spread).toFixed(2));
  const bidPrice = activePrice;

  const firstCandle = candles[0];
  const lastCandle = candles[candles.length - 1];
  const ohlc = {
    o: lastCandle?.open ?? activePrice,
    h: lastCandle?.high ?? activePrice,
    l: lastCandle?.low ?? activePrice,
    c: activePrice,
    chgPct:
      firstCandle && firstCandle.open > 0
        ? (((activePrice - firstCandle.open) / firstCandle.open) * 100).toFixed(2)
        : "0.00",
  };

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

  // Draw TradingView/XM-style candlestick chart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(260, rect.height);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Background & subtle grid
    ctx.fillStyle = "#0b101b";
    ctx.fillRect(0, 0, w, h);

    const padLeft = 10;
    const padRight = 76;
    const padTop = 16;
    const padBottom = 26;
    const plotW = Math.max(60, w - padLeft - padRight);
    const plotH = Math.max(60, h - padTop - padBottom);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const y = padTop + (plotH * i) / 5;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
    }

    const total = candles.length;
    if (total > 0) {
      const count = Math.min(total, Math.max(15, visibleBars));
      const endIdx = Math.max(count, total - panOffset);
      const startIdx = Math.max(0, endIdx - count);
      const slice = candles.slice(startIdx, endIdx);

      let minP = Infinity;
      let maxP = -Infinity;
      let maxVol = 1;
      for (const c of slice) {
        if (c.low < minP) minP = c.low;
        if (c.high > maxP) maxP = c.high;
        if (c.volume > maxVol) maxVol = c.volume;
      }

      // Include open trade entry/SL/TP lines in scale if close
      const symbolTrades = openTrades.filter((t) => t.symbol === symbol);
      for (const t of symbolTrades) {
        if (t.entryPrice > maxP * 0.94 && t.entryPrice < maxP * 1.06) maxP = Math.max(maxP, t.entryPrice);
        if (t.entryPrice < minP * 1.06 && t.entryPrice > minP * 0.94) minP = Math.min(minP, t.entryPrice);
      }

      const span = Math.max(0.01, maxP - minP);
      const yForPrice = (p: number) => padTop + ((maxP - p) / span) * plotH;
      const stepX = plotW / slice.length;
      const bodyW = Math.max(2, Math.min(14, stepX * 0.68));

      // Volume histogram
      for (let i = 0; i < slice.length; i++) {
        const c = slice[i];
        const x = padLeft + i * stepX + stepX / 2;
        const up = c.close >= c.open;
        const vh = (c.volume / maxVol) * (plotH * 0.16);
        ctx.fillStyle = up ? "rgba(16, 185, 129, 0.16)" : "rgba(244, 63, 94, 0.16)";
        ctx.fillRect(x - bodyW / 2, padTop + plotH - vh, bodyW, vh);
      }

      // Candles + wicks
      for (let i = 0; i < slice.length; i++) {
        const c = slice[i];
        const x = padLeft + i * stepX + stepX / 2;
        const up = c.close >= c.open;
        const color = up ? "#10b981" : "#f43f5e";
        ctx.strokeStyle = color;
        ctx.fillStyle = color;

        ctx.beginPath();
        ctx.moveTo(x, yForPrice(c.high));
        ctx.lineTo(x, yForPrice(c.low));
        ctx.stroke();

        const yOpen = yForPrice(c.open);
        const yClose = yForPrice(c.close);
        const top = Math.min(yOpen, yClose);
        const height = Math.max(1.5, Math.abs(yClose - yOpen));
        ctx.fillRect(x - bodyW / 2, top, bodyW, height);
      }

      // Price axis labels
      ctx.fillStyle = "#94a3b8";
      ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
      for (let i = 0; i <= 5; i++) {
        const p = maxP - (span * i) / 5;
        const y = padTop + (plotH * i) / 5;
        ctx.fillText(p.toFixed(2), padLeft + plotW + 8, y + 4);
      }

      // Open trade entry lines
      for (const t of symbolTrades) {
        const yEntry = yForPrice(t.entryPrice);
        if (yEntry >= padTop && yEntry <= padTop + plotH) {
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = t.side === "BUY" ? "#34d399" : "#fb7185";
          ctx.beginPath();
          ctx.moveTo(padLeft, yEntry);
          ctx.lineTo(padLeft + plotW, yEntry);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Live price line + badge
      const yLive = yForPrice(activePrice);
      if (yLive >= padTop && yLive <= padTop + plotH) {
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = "#38bdf8";
        ctx.beginPath();
        ctx.moveTo(padLeft, yLive);
        ctx.lineTo(padLeft + plotW, yLive);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#0284c7";
        ctx.fillRect(padLeft + plotW + 2, yLive - 10, padRight - 4, 20);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(activePrice.toFixed(2), padLeft + plotW + 8, yLive + 4);
      }

      // Time axis label
      const firstT = new Date(slice[0].time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const lastT = new Date(slice[slice.length - 1].time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      ctx.fillStyle = "#64748b";
      ctx.fillText(firstT, padLeft, h - 8);
      ctx.fillText(lastT, padLeft + plotW - 44, h - 8);

      // Crosshair
      if (crosshair) {
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
        ctx.beginPath();
        ctx.moveTo(crosshair.x, padTop);
        ctx.lineTo(crosshair.x, padTop + plotH);
        ctx.moveTo(padLeft, crosshair.y);
        ctx.lineTo(padLeft + plotW, crosshair.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    ctx.restore();
  }, [candles, visibleBars, panOffset, activePrice, openTrades, symbol, crosshair]);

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
      {/* Top MT5/XM Account Strip */}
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

      {/* TradingView/XM-Style Chart Card */}
      <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {symbols.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => { setSymbol(s); setPanOffset(0); }}
                className={`rounded-lg px-3 py-1.5 text-xs font-mono font-semibold ${
                  symbol === s
                    ? "bg-emerald-500 text-slate-950"
                    : "border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {s.replace("USDT", " / USDT")}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => { setTimeframe(tf); setPanOffset(0); }}
                className={`rounded-md px-2.5 py-1 text-xs font-mono ${
                  timeframe === tf
                    ? "bg-sky-500 text-slate-950 font-bold"
                    : "border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {tf}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setVisibleBars((v) => Math.max(25, v - 15))}
              className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-xs font-mono text-slate-300"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => setVisibleBars((v) => Math.min(180, v + 15))}
              className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-xs font-mono text-slate-300"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => setPanOffset(0)}
              className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs font-mono text-slate-200"
            >
              Latest
            </button>
          </div>
        </div>

        {/* OHLC Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
            <strong className="text-white">{symbol}</strong>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300 font-bold">
              ${activePrice.toFixed(2)}
            </span>
            <span>O: {ohlc.o.toFixed(2)}</span>
            <span>H: {ohlc.h.toFixed(2)}</span>
            <span>L: {ohlc.l.toFixed(2)}</span>
            <span>C: {ohlc.c.toFixed(2)}</span>
            <span className={Number(ohlc.chgPct) >= 0 ? "text-emerald-400" : "text-rose-400"}>
              {Number(ohlc.chgPct) >= 0 ? `+${ohlc.chgPct}%` : `${ohlc.chgPct}%`}
            </span>
          </div>
          <span className="text-slate-400">FX: ₹{usdInrRate}/$ • Drag chart to pan</span>
        </div>

        {/* Candlestick Canvas */}
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#0b101b]">
          <canvas
            ref={canvasRef}
            className="h-[380px] w-full cursor-crosshair block"
            onMouseDown={(e) => {
              dragRef.current = { active: true, startX: e.clientX, startPan: panOffset };
            }}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - r.left;
              const y = e.clientY - r.top;
              setCrosshair({ x, y, price: activePrice, label: symbol });
              if (dragRef.current.active) {
                const dx = e.clientX - dragRef.current.startX;
                const barsDelta = Math.round(dx / 10);
                const maxPan = Math.max(0, candles.length - visibleBars);
                setPanOffset(Math.max(0, Math.min(maxPan, dragRef.current.startPan + barsDelta)));
              }
            }}
            onMouseUp={() => { dragRef.current.active = false; }}
            onMouseLeave={() => { dragRef.current.active = false; setCrosshair(null); }}
          />
        </div>

        {/* Order Ticket */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5 items-end pt-1">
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

      {/* Trade History */}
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
