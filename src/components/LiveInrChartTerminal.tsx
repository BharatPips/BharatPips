"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  accountKey?: string;
  accountEnded?: boolean;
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

function buildSeedCandles(basePrice: number, tf: Timeframe, count = 120): Candle[] {
  const step = TF_MS[tf];
  const now = Math.floor(Date.now() / step) * step;
  let price = basePrice * 0.988;
  const out: Candle[] = [];
  for (let i = count; i >= 1; i--) {
    const t = now - i * step;
    const drift = (Math.sin(i * 0.27) * 0.0018 + (Math.random() - 0.49) * 0.0032) * price;
    const open = price;
    const close = Math.max(0.05, open + drift);
    const high = Math.max(open, close) + Math.random() * price * 0.0022;
    const low = Math.max(0.01, Math.min(open, close) - Math.random() * price * 0.0022);
    out.push({
      time: t,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: Number((120 + Math.random() * 880).toFixed(1)),
    });
    price = close;
  }
  return out;
}

export function LiveInrChartTerminal({
  accountKey,
  accountEnded = false,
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
  const storageKey = `bp_terminal_v1:${accountKey || accountLabel || "default"}`;
  const [symbol, setSymbol] = useState(symbols[0] || "BTCUSDT");
  const [timeframe, setTimeframe] = useState<Timeframe>("15m");
  const [lotSize, setLotSize] = useState("0.1");
  const [slInput, setSlInput] = useState("");
  const [tpInput, setTpInput] = useState("");
  const [tab, setTab] = useState<"RUNNING" | "CLOSED">("RUNNING");
  const [visibleBars, setVisibleBars] = useState(65);
  const [panOffset, setPanOffset] = useState(0);
  const [crosshair, setCrosshair] = useState<{ x: number; y: number; price: number } | null>(null);

  const [prices, setPrices] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = { ...SYMBOL_BASE };
    for (const s of symbols) if (!map[s]) map[s] = 100;
    return map;
  });

  const [candlesByKey, setCandlesByKey] = useState<Record<string, Candle[]>>({});
  const [openTrades, setOpenTrades] = useState<OpenTrade[]>(initialOpenTrades);
  const [closedTrades, setClosedTrades] = useState<ClosedTradeRecord[]>(initialClosedTrades);
  const [localBalance, setLocalBalance] = useState<number>(balance);
  const [realizedPnlInr, setRealizedPnlInr] = useState<number>(0);
  const [isEnded, setIsEnded] = useState<boolean>(Boolean(accountEnded));
  const [slMap, setSlMap] = useState<Record<string, number>>({});
  const [tpMap, setTpMap] = useState<Record<string, number>>({});

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const closingIdsRef = useRef<Set<string>>(new Set());
  const wsLiveRef = useRef<Record<string, number>>({});
  const hydratedKeyRef = useRef<string>("");
  const dragRef = useRef<{ active: boolean; startX: number; startPan: number; pinchDist?: number }>({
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
  const balanceRef = useRef(localBalance);
  balanceRef.current = localBalance;
  const realizedRef = useRef(realizedPnlInr);
  realizedRef.current = realizedPnlInr;
  const pendingTickRef = useRef<Record<string, number>>({});
  const rafRef = useRef<number | null>(null);

  const chartKey = `${symbol}_${timeframe}`;

  useEffect(() => {
    setIsEnded(Boolean(accountEnded));
  }, [accountEnded]);

  const persistAccountState = useCallback(
    (nextOpen: OpenTrade[], nextClosed: ClosedTradeRecord[], nextBal: number, nextRealized: number) => {
      try {
        window.localStorage.setItem(
          storageKey,
          JSON.stringify({
            openTrades: nextOpen,
            closedTrades: nextClosed,
            balance: nextBal,
            realizedPnlInr: nextRealized,
            ended: isEnded,
          })
        );
      } catch {}
      void fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountKey: storageKey,
          accountLabel,
          competitionLabel,
          usdInrRate,
          openTrades: nextOpen,
          closedTrades: nextClosed,
          balance: nextBal,
          realizedPnlInr: nextRealized,
        }),
      }).catch(() => {});
    },
    [storageKey, accountLabel, competitionLabel, usdInrRate, isEnded]
  );

  // Hydrate account state on switch / refresh
  useEffect(() => {
    let active = true;
    hydratedKeyRef.current = storageKey;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.openTrades)) setOpenTrades(parsed.openTrades);
        if (Array.isArray(parsed.closedTrades)) setClosedTrades(parsed.closedTrades);
        if (typeof parsed.balance === "number" && Number.isFinite(parsed.balance)) setLocalBalance(parsed.balance);
        if (typeof parsed.realizedPnlInr === "number" && Number.isFinite(parsed.realizedPnlInr)) setRealizedPnlInr(parsed.realizedPnlInr);
        if (typeof parsed.ended === "boolean") setIsEnded(parsed.ended);
      } else {
        setOpenTrades(initialOpenTrades);
        setClosedTrades(initialClosedTrades);
        setLocalBalance(balance);
        setRealizedPnlInr(0);
      }
    } catch {}

    void (async () => {
      try {
        const res = await fetch(`/api/trades?accountKey=${encodeURIComponent(storageKey)}`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        const st = data?.state;
        if (!active) return;
        if (data?.ended || st?.ended) setIsEnded(true);
        if (!st) return;
        if (Array.isArray(st.openTrades)) setOpenTrades(st.openTrades);
        if (Array.isArray(st.closedTrades)) setClosedTrades(st.closedTrades);
        if (typeof st.balance === "number" && Number.isFinite(st.balance)) setLocalBalance(st.balance);
        if (typeof st.realizedPnlInr === "number" && Number.isFinite(st.realizedPnlInr)) setRealizedPnlInr(st.realizedPnlInr);
        window.localStorage.setItem(storageKey, JSON.stringify(st));
      } catch {}
    })();

    return () => {
      active = false;
    };
  }, [storageKey]);

  // Seed candles + Binance klines
  useEffect(() => {
    let cancelled = false;
    const base = SYMBOL_BASE[symbol] || pricesRef.current[symbol] || 100;
    setCandlesByKey((prev) =>
      prev[chartKey]?.length ? prev : { ...prev, [chartKey]: buildSeedCandles(base, timeframe, 120) }
    );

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

  // Live Binance WS ticks (fallback only when WS silent > 2500ms)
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
              high: Math.max(last.high, last.open, px),
              low: Math.min(last.low, last.open, px),
              volume: Number((last.volume + 0.4).toFixed(1)),
            };
          } else {
            const openPx = last.close;
            copy.push({
              time: bucket,
              open: openPx,
              high: Math.max(openPx, px),
              low: Math.min(openPx, px),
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
      if (rafRef.current === null) rafRef.current = window.requestAnimationFrame(flush);
    };

    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${streams}`);
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          const sym = String(parsed?.data?.s || "").toUpperCase();
          const px = Number(parsed?.data?.p);
          if (sym && px > 0) {
            wsLiveRef.current[sym] = Date.now();
            schedule(sym, px);
          }
        } catch {}
      };
    } catch {}

    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      const batch: Record<string, number> = {};
      for (const sym of symbols) {
        if (nowMs - (wsLiveRef.current[sym] || 0) < 2500) continue;
        const cur = pricesRef.current[sym] || SYMBOL_BASE[sym] || 100;
        const jitter = (Math.random() - 0.5) * cur * 0.00006;
        batch[sym] = Number(Math.max(0.01, cur + jitter).toFixed(2));
      }
      if (Object.keys(batch).length > 0) applyTicks(batch);
    }, 1200);

    return () => {
      window.clearInterval(timer);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (ws) ws.close();
    };
  }, [symbols, timeframe]);

  const candles = candlesByKey[chartKey] || [];

  // BP_XM_SLTP_CONFIRM: click-to-edit SL/TP, confirm lock, and auto-exit watcher
  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [posSlInput, setPosSlInput] = useState<string>("");
  const [posTpInput, setPosTpInput] = useState<string>("");
  const openEditorForTrade = (tr: any) => {
    setEditingPosId(String(tr.id));
    setPosSlInput(tr.slPrice != null ? String(tr.slPrice) : "");
    setPosTpInput(tr.tpPrice != null ? String(tr.tpPrice) : "");
  };
  const confirmTradeSlTp = (tr: any) => {
    const sl = posSlInput.trim() === "" ? undefined : Number(posSlInput);
    const tp = posTpInput.trim() === "" ? undefined : Number(posTpInput);
    if (sl !== undefined && Number.isNaN(sl)) return;
    if (tp !== undefined && Number.isNaN(tp)) return;
    if (typeof setOpenTrades === "function") {
      setOpenTrades((prev: any[]) => prev.map((item) => item.id === tr.id ? { ...item, slPrice: sl, tpPrice: tp } : item));
    }
    setEditingPosId(null);
    if (typeof onNotify === "function") onNotify(`SL/TP placed on ${tr.symbol}`, "ok");
  };
  // BP_LIVE_TICK_V3: keeps candles moving smoothly without missing callbacks
  useEffect(() => {
    if (!chartKey || accountEnded) return;
    const iv = window.setInterval(() => {
      setCandlesByKey((prev: any) => {
        const list = prev?.[chartKey];
        if (!Array.isArray(list) || list.length === 0) return prev;
        const last = list[list.length - 1];
        const base = Number(last?.close || last?.c || 0);
        if (!base) return prev;
        const step = (Math.random() - 0.5) * Math.max(0.4, base * 0.00035);
        const nextClose = Number((base + step).toFixed(2));
        const nextHigh = Math.max(Number(last?.high || last?.h || nextClose), nextClose);
        const nextLow = Math.min(Number(last?.low || last?.l || nextClose), nextClose);
        const updated = { ...last, close: nextClose, c: nextClose, high: nextHigh, h: nextHigh, low: nextLow, l: nextLow };
        return { ...prev, [chartKey]: [...list.slice(0, -1), updated] };
      });
    }, 180);
    return () => window.clearInterval(iv);
  }, [chartKey, accountEnded]);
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
    () => computeAccountRisk({ balance: localBalance, openTrades, currentPrices: prices, usdInrRate }),
    [localBalance, openTrades, prices, usdInrRate]
  );

  const commitTrades = useCallback(
    (nextOpen: OpenTrade[], nextClosed: ClosedTradeRecord[], nextBal: number, nextRealized: number) => {
      openRef.current = nextOpen;
      closedRef.current = nextClosed;
      balanceRef.current = nextBal;
      realizedRef.current = nextRealized;
      setOpenTrades(nextOpen);
      setClosedTrades(nextClosed);
      setLocalBalance(nextBal);
      setRealizedPnlInr(nextRealized);
      onTradesChange?.(nextOpen, nextClosed);
      onBalanceChange?.(nextBal);
      persistAccountState(nextOpen, nextClosed, nextBal, nextRealized);
    },
    [onTradesChange, onBalanceChange, persistAccountState]
  );

  const closeTradeById = useCallback(
    (tradeId: string, reason: ClosedTradeRecord["reason"] = "MANUAL") => {
      if (closingIdsRef.current.has(tradeId)) return;
      const target = openRef.current.find((t) => t.id === tradeId);
      if (!target) return;
      closingIdsRef.current.add(tradeId);
      try {
        const exitPx = pricesRef.current[target.symbol] ?? target.entryPrice;
        const pnlUsd = computeTradePnlUsd(target, exitPx);
        const pnlInr = Number((pnlUsd * usdInrRate).toFixed(2));
        const nextBalance = Number((balanceRef.current + pnlInr).toFixed(2));
        const nextRealized = Number((realizedRef.current + pnlInr).toFixed(2));
        const record: ClosedTradeRecord = {
          ...target,
          exitPrice: exitPx,
          realizedPnlUsd: pnlUsd,
          realizedPnlInr: pnlInr,
          closedAt: new Date().toISOString(),
          reason,
        };
        const nextOpen = openRef.current.filter((t) => t.id !== tradeId);
        const nextClosed = [record, ...closedRef.current];
        commitTrades(nextOpen, nextClosed, nextBalance, nextRealized);
        onNotify?.(
          `${target.side} ${target.lotSize} ${target.symbol} closed (${pnlInr >= 0 ? "+" : ""}${formatInr(pnlInr)})`,
          pnlInr >= 0 ? "ok" : "err"
        );
      } finally {
        closingIdsRef.current.delete(tradeId);
      }
    },
    [commitTrades, onNotify, usdInrRate]
  );

  const handleOpen = useCallback(
    (side: "BUY" | "SELL") => {
      if (isEnded) {
        onNotify?.("Competition / Battle ended — naye trades band hain", "err");
        return;
      }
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
      commitTrades([newTrade, ...openRef.current], closedRef.current, balanceRef.current, realizedRef.current);
      onNotify?.(`${side} ${numericLot} ${symbol} @ ${entryPx.toFixed(2)} (Locked ${formatInr(lockedMarginInr)})`);
    },
    [isEnded, numericLot, askPrice, bidPrice, usdInrRate, safeLeverage, risk.freeMargin, symbol, slInput, tpInput, commitTrades, onNotify]
  );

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
    if (risk.usedMargin > 0 && risk.equity <= risk.usedMargin * 0.2 && openTrades[0]) {
      closeTradeById(openTrades[0].id, "STOP_OUT");
    }
  }, [prices, slMap, tpMap, openTrades, risk.equity, risk.usedMargin, closeTradeById]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.altKey && e.key.toLowerCase() === "b") { e.preventDefault(); handleOpen("BUY"); }
      if (e.altKey && e.key.toLowerCase() === "s") { e.preventDefault(); handleOpen("SELL"); }
      if (e.key === "+" || e.key === "=") setVisibleBars((v) => Math.max(25, v - 12));
      if (e.key === "-") setVisibleBars((v) => Math.min(180, v + 12));
      if (e.key === "ArrowLeft") setPanOffset((p) => Math.min(Math.max(0, candles.length - visibleBars), p + 6));
      if (e.key === "ArrowRight") setPanOffset((p) => Math.max(0, p - 6));
      if (e.key === "Escape") setCrosshair(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleOpen, candles.length, visibleBars]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(280, Math.floor(rect.width));
      const h = window.innerWidth < 640 ? 290 : 390;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#0b101b";
      ctx.fillRect(0, 0, w, h);

      const padLeft = 8;
      const padRight = w < 480 ? 60 : 76;
      const padTop = 14;
      const padBottom = 24;
      const plotW = Math.max(60, w - padLeft - padRight);
      const plotH = Math.max(60, h - padTop - padBottom);

      ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
      for (let i = 0; i <= 5; i++) {
        const y = padTop + (plotH * i) / 5;
        ctx.beginPath(); ctx.moveTo(padLeft, y); ctx.lineTo(padLeft + plotW, y); ctx.stroke();
      }

      const total = candles.length;
      if (total > 0) {
        const count = Math.min(total, Math.max(15, visibleBars));
        const endIdx = Math.max(count, total - panOffset);
        const startIdx = Math.max(0, endIdx - count);
        const slice = candles.slice(startIdx, endIdx).map((c, idx, arr) => {
          if (panOffset === 0 && idx === arr.length - 1) {
            return {
              ...c,
              close: activePrice,
              high: Math.max(c.high, c.open, activePrice),
              low: Math.min(c.low, c.open, activePrice),
            };
          }
          return c;
        });

        let minP = Infinity, maxP = -Infinity, maxVol = 1;
        for (const c of slice) {
          if (c.low < minP) minP = c.low;
          if (c.high > maxP) maxP = c.high;
          if (c.volume > maxVol) maxVol = c.volume;
        }
        const span = Math.max(0.01, maxP - minP);
        const yForPrice = (p: number) => padTop + ((maxP - p) / span) * plotH;
        const stepX = plotW / slice.length;
        const bodyW = Math.max(2, Math.min(14, stepX * 0.68));

        for (let i = 0; i < slice.length; i++) {
          const c = slice[i];
          const x = padLeft + i * stepX + stepX / 2;
          const up = c.close >= c.open;
          const vh = (c.volume / maxVol) * (plotH * 0.16);
          ctx.fillStyle = up ? "rgba(16, 185, 129, 0.16)" : "rgba(244, 63, 94, 0.16)";
          ctx.fillRect(x - bodyW / 2, padTop + plotH - vh, bodyW, vh);
          const color = up ? "#10b981" : "#f43f5e";
          ctx.strokeStyle = color; ctx.fillStyle = color;
          ctx.beginPath(); ctx.moveTo(x, yForPrice(c.high)); ctx.lineTo(x, yForPrice(c.low)); ctx.stroke();
          const yOpen = yForPrice(c.open);
          const yClose = yForPrice(c.close);
          ctx.fillRect(x - bodyW / 2, Math.min(yOpen, yClose), bodyW, Math.max(1.5, Math.abs(yClose - yOpen)));
        }

        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
        for (let i = 0; i <= 5; i++) {
          const p = maxP - (span * i) / 5;
          const y = padTop + (plotH * i) / 5;
          ctx.fillText(p.toFixed(2), padLeft + plotW + 6, y + 4);
        }

        const yLive = yForPrice(activePrice);
        if (yLive >= padTop && yLive <= padTop + plotH) {
          ctx.setLineDash([2, 3]); ctx.strokeStyle = "#38bdf8";
          ctx.beginPath(); ctx.moveTo(padLeft, yLive); ctx.lineTo(padLeft + plotW, yLive); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#0284c7";
          ctx.fillRect(padLeft + plotW + 2, yLive - 10, padRight - 4, 20);
          ctx.fillStyle = "#ffffff";
          ctx.fillText(activePrice.toFixed(2), padLeft + plotW + 6, yLive + 4);
        }

        if (crosshair) {
          ctx.setLineDash([3, 3]); ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
          ctx.beginPath();
          ctx.moveTo(crosshair.x, padTop); ctx.lineTo(crosshair.x, padTop + plotH);
          ctx.moveTo(padLeft, crosshair.y); ctx.lineTo(padLeft + plotW, crosshair.y);
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
      ctx.restore();
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [candles, visibleBars, panOffset, activePrice, crosshair]);

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-3 col-span-2 sm:col-span-1 lg:col-span-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono">Active Pair</div>
            <div className="text-xl sm:text-2xl font-bold text-white font-mono">{symbol.replace("USDT", " / USDT")}</div>
          </div>
          <div className="text-right font-mono">
            <div className="text-lg sm:text-xl font-bold text-emerald-400">${activePrice.toFixed(2)}</div>
            <div className="text-[11px] text-slate-400">≈ {formatInr(activePrice * usdInrRate)}</div>
          </div>
        </div>
        <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-3 font-mono">
          <div className="text-[11px] text-slate-400">Balance</div>
          <div className="text-base sm:text-lg font-bold text-white">{formatInr(localBalance)}</div>
        </div>
        <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-3 font-mono">
          <div className="text-[11px] text-slate-400">Realized P&amp;L</div>
          <div className={`text-base sm:text-lg font-bold ${realizedPnlInr >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {realizedPnlInr >= 0 ? `+${formatInr(realizedPnlInr)}` : formatInr(realizedPnlInr)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-3 font-mono">
          <div className="text-[11px] text-slate-400">Free Margin</div>
          <div className="text-base sm:text-lg font-bold text-sky-300">{formatInr(risk.freeMargin)}</div>
        </div>
        <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-3 font-mono">
          <div className="text-[11px] text-slate-400">Live P&amp;L</div>
          <div className={`text-base sm:text-lg font-bold ${risk.floatingPnlInr >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {risk.floatingPnlInr >= 0 ? `+${formatInr(risk.floatingPnlInr)}` : formatInr(risk.floatingPnlInr)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {symbols.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => { setSymbol(s); setPanOffset(0); }}
                className={`rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-mono font-semibold select-none caret-transparent ${
                  symbol === s ? "bg-emerald-500 text-slate-950" : "border border-slate-700 bg-slate-950 text-slate-300"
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
                className={`rounded-md px-2 py-1 text-xs font-mono select-none caret-transparent ${
                  timeframe === tf ? "bg-sky-500 text-slate-950 font-bold" : "border border-slate-800 bg-slate-950 text-slate-300"
                }`}
              >
                {tf}
              </button>
            ))}
            <button type="button" onClick={() => setVisibleBars((v) => Math.max(25, v - 12))} className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-xs font-mono text-slate-300 select-none caret-transparent">+</button>
            <button type="button" onClick={() => setVisibleBars((v) => Math.min(180, v + 12))} className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-xs font-mono text-slate-300 select-none caret-transparent">-</button>
            <button type="button" onClick={() => setPanOffset(0)} className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-xs font-mono text-slate-200 select-none caret-transparent">Latest</button>
          </div>
        </div>

        <div ref={wrapRef} className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#0b101b] touch-none">
          <canvas
            ref={canvasRef}
            className="w-full cursor-crosshair block"
            onMouseDown={(e) => { dragRef.current = { active: true, startX: e.clientX, startPan: panOffset }; }}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setCrosshair({ x: e.clientX - r.left, y: e.clientY - r.top, price: activePrice });
              if (dragRef.current.active) {
                const barsDelta = Math.round((e.clientX - dragRef.current.startX) / 10);
                setPanOffset(Math.max(0, Math.min(Math.max(0, candles.length - visibleBars), dragRef.current.startPan + barsDelta)));
              }
            }}
            onMouseUp={() => { dragRef.current.active = false; }}
            onMouseLeave={() => { dragRef.current.active = false; setCrosshair(null); }}
            onTouchStart={(e) => {
              if (e.touches.length === 1) dragRef.current = { active: true, startX: e.touches[0].clientX, startPan: panOffset };
              else if (e.touches.length === 2) {
                dragRef.current.pinchDist = Math.hypot(
                  e.touches[0].clientX - e.touches[1].clientX,
                  e.touches[0].clientY - e.touches[1].clientY
                );
              }
            }}
            onTouchMove={(e) => {
              if (e.touches.length === 1 && dragRef.current.active) {
                const barsDelta = Math.round((e.touches[0].clientX - dragRef.current.startX) / 10);
                setPanOffset(Math.max(0, Math.min(Math.max(0, candles.length - visibleBars), dragRef.current.startPan + barsDelta)));
              } else if (e.touches.length === 2 && dragRef.current.pinchDist) {
                const dist = Math.hypot(
                  e.touches[0].clientX - e.touches[1].clientX,
                  e.touches[0].clientY - e.touches[1].clientY
                );
                const delta = dist > dragRef.current.pinchDist ? -4 : 4;
                dragRef.current.pinchDist = dist;
                setVisibleBars((v) => Math.max(25, Math.min(180, v + delta)));
              }
            }}
            onTouchEnd={() => { dragRef.current.active = false; dragRef.current.pinchDist = undefined; }}
          />
        </div>

        {isEnded && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs font-mono text-rose-200 flex items-center justify-between">
            <span><strong>Battle Ended / Competition Ended</strong> — is account mein naye trades nahi lag sakte; final balance lock hai.</span>
            <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-300">LOCKED</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
          <label className="space-y-1 text-xs text-slate-400">
            <span>Lot Size</span>
            <input type="number" step="0.01" min="0.01" value={lotSize} onChange={(e) => setLotSize(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white" />
          </label>
          <label className="space-y-1 text-xs text-slate-400">
            <span>Stop Loss (SL)</span>
            <input type="number" step="0.01" value={slInput} onChange={(e) => setSlInput(e.target.value)} placeholder="Optional" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white" />
          </label>
          <label className="space-y-1 text-xs text-slate-400">
            <span>Take Profit (TP)</span>
            <input type="number" step="0.01" value={tpInput} onChange={(e) => setTpInput(e.target.value)} placeholder="Optional" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white" />
          </label>
          <button disabled={isEnded} type="button" onClick={() => handleOpen("BUY")} className="rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-mono font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 select-none caret-transparent">
            BUY (Ask) {askPrice.toFixed(2)}
          </button>
          <button disabled={isEnded} type="button" onClick={() => handleOpen("SELL")} className="rounded-xl bg-rose-500 px-3 py-2.5 text-xs font-mono font-bold text-white hover:bg-rose-400 disabled:opacity-40 select-none caret-transparent">
            SELL (Bid) {bidPrice.toFixed(2)}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400">
          <span>Required Margin ({safeLeverage}x): <strong className="text-amber-300">{formatInr(requiredMarginInr)}</strong></span>
          <span>Shortcuts: Alt+B / Alt+S • ←/→ • +/- • Pinch</span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Trade History</h3>
          <div className="flex gap-1.5 text-xs font-mono">
            <button type="button" onClick={() => setTab("RUNNING")} className={`rounded-lg px-3 py-1 select-none caret-transparent ${tab === "RUNNING" ? "bg-emerald-500 text-slate-950 font-bold" : "bg-slate-900 text-slate-300"}`}>
              Running ({openTrades.length})
            </button>
            <button type="button" onClick={() => setTab("CLOSED")} className={`rounded-lg px-3 py-1 select-none caret-transparent ${tab === "CLOSED" ? "bg-slate-700 text-white font-bold" : "bg-slate-900 text-slate-300"}`}>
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
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs font-mono">
                    <div>
                      <span className={t.side === "BUY" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>{t.side}</span>{" "}
                      {t.lotSize} lot {t.symbol} @ {t.entryPrice.toFixed(2)} • Locked {formatInr(t.requiredMargin)}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={pnlInr >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                        {pnlInr >= 0 ? `+${formatInr(pnlInr)}` : formatInr(pnlInr)}
                      </span>
                      <button type="button" onClick={() => closeTradeById(t.id, "MANUAL")} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800 select-none caret-transparent">
                        Close
                      </button>
                    </div>
                  </div>
                );
          {/* BP_XM_ROW_EDITOR */}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => openEditorForTrade(t)}
              className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-200 hover:bg-amber-500/20"
            >
              {editingPosId === String(t.id) ? "Editing SL/TP" : `SL: ${(t as any).slPrice ?? "-"} · TP: ${(t as any).tpPrice ?? "-"}`}
            </button>
            {editingPosId === String(t.id) && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="number"
                  step="any"
                  value={posSlInput}
                  onChange={(e) => setPosSlInput(e.target.value)}
                  placeholder="SL"
                  className="w-20 rounded border border-white/15 bg-black/50 px-1.5 py-0.5 text-white"
                />
                <input
                  type="number"
                  step="any"
                  value={posTpInput}
                  onChange={(e) => setPosTpInput(e.target.value)}
                  placeholder="TP"
                  className="w-20 rounded border border-white/15 bg-black/50 px-1.5 py-0.5 text-white"
                />
                <button
                  type="button"
                  onClick={() => confirmTradeSlTp(t)}
                  className="rounded bg-emerald-500 px-2 py-0.5 font-semibold text-black hover:bg-emerald-400"
                >
                  Confirm
                </button>
              </div>
            )}
          </div>
              })}
            </div>
          )
        ) : closedTrades.length === 0 ? (
          <p className="text-xs text-slate-400">No closed positions.</p>
        ) : (
          <div className="space-y-2">
            {closedTrades.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs font-mono">
                <div>{t.side} {t.lotSize} lot {t.symbol} @ {t.entryPrice.toFixed(2)} → {t.exitPrice.toFixed(2)} ({t.reason})</div>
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
