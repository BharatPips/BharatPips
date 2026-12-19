"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

export interface CandleBar {
  time: number | string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface ChartPositionLine {
  id?: string | number;
  side?: "BUY" | "SELL" | string;
  entryPrice?: number;
  price?: number;
  lot?: number;
  pnl?: number;
}

export interface LightweightTradingChartProps {
  candles: CandleBar[];
  livePrice?: number;
  bidPrice?: number;
  askPrice?: number;
  symbol?: string;
  timeframe?: string;
  height?: number;
  slPrice?: number | null;
  tpPrice?: number | null;
  positions?: ChartPositionLine[];
  showSlLine?: boolean;
  showTpLine?: boolean;
  onSelectPrice?: (price: number) => void;
  [key: string]: any;
}

export default function LightweightTradingChart(props: LightweightTradingChartProps) {
  const {
    candles: rawCandles = [],
    livePrice: propLivePrice,
    bidPrice,
    askPrice,
    symbol = "BTC / USDT",
    height = 380,
    slPrice = null,
    tpPrice = null,
    positions = [],
  } = props;

  // Hard cap: max 1000 historical candles
  const candles = useMemo(() => {
    const arr = Array.isArray(rawCandles) ? rawCandles : [];
    return arr.slice(-1000);
  }, [rawCandles]);

  // Single source of truth for running live price
  const livePrice = useMemo(() => {
    if (typeof propLivePrice === "number" && Number.isFinite(propLivePrice) && propLivePrice > 0) {
      return propLivePrice;
    }
    if (typeof bidPrice === "number" && Number.isFinite(bidPrice) && bidPrice > 0) {
      return bidPrice;
    }
    if (candles.length > 0) {
      return Number(candles[candles.length - 1].close);
    }
    return NaN;
  }, [propLivePrice, bidPrice, candles]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [width, setWidth] = useState<number>(800);
  const [visibleCount, setVisibleCount] = useState<number>(60);
  const [rightOffset, setRightOffset] = useState<number>(0); // 0 = latest candle on right
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    price: number;
    bar: CandleBar | null;
  } | null>(null);

  const dragRef = useRef<{ active: boolean; startX: number; startOffset: number }>({
    active: false,
    startX: 0,
    startOffset: 0,
  });

  // Responsive container width
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(320, Math.floor(el.clientWidth)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Slice visible candles based on zoom & pan
  const view = useMemo(() => {
    const total = candles.length;
    const clampedCount = Math.max(15, Math.min(250, visibleCount));
    const maxOffset = Math.max(0, total - clampedCount);
    const clampedOffset = Math.max(0, Math.min(maxOffset, rightOffset));
    const end = total - clampedOffset;
    const start = Math.max(0, end - clampedCount);
    const slice = candles.slice(start, end);
    return { slice, start, end, clampedCount, clampedOffset, maxOffset };
  }, [candles, visibleCount, rightOffset]);

  // Draw TradingView / Groww style chart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = "#0b0f19";
    ctx.fillRect(0, 0, width, height);

    const padLeft = 8;
    const padRight = 82;
    const padTop = 18;
    const padBottom = 26;
    const plotW = Math.max(120, width - padLeft - padRight);
    const plotH = Math.max(100, height - padTop - padBottom);

    const bars = view.slice;
    if (!bars.length) {
      ctx.fillStyle = "#64748b";
      ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillText("Waiting for candles...", padLeft + plotW / 2, padTop + plotH / 2);
      return;
    }

    // Compute visible Y range (includes live price so the line stays aligned)
    let rawMin = Math.min(...bars.map((b) => Number(b.low)));
    let rawMax = Math.max(...bars.map((b) => Number(b.high)));
    if (Number.isFinite(livePrice) && view.clampedOffset === 0) {
      rawMin = Math.min(rawMin, livePrice);
      rawMax = Math.max(rawMax, livePrice);
    }
    const span = Math.max(1e-6, rawMax - rawMin);
    const minP = rawMin - span * 0.08;
    const maxP = rawMax + span * 0.08;

    const priceToY = (price: number) =>
      padTop + ((maxP - price) / Math.max(1e-9, maxP - minP)) * plotH;

    // Subtle horizontal grid & right-axis price ticks
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    const tickSteps = 5;
    for (let i = 0; i <= tickSteps; i++) {
      const p = minP + ((maxP - minP) * i) / tickSteps;
      const y = priceToY(p);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
      ctx.fillText(p.toFixed(2), padLeft + plotW + 8, y);
    }

    // Draw candles
    const stepX = plotW / Math.max(1, bars.length);
    const bodyW = Math.max(2, Math.min(14, stepX * 0.64));

    bars.forEach((bar, i) => {
      const open = Number(bar.open);
      const high = Number(bar.high);
      const low = Number(bar.low);
      const close = i === bars.length - 1 && view.clampedOffset === 0 && Number.isFinite(livePrice)
        ? livePrice
        : Number(bar.close);

      const isBull = close >= open;
      const color = isBull ? "#10b981" : "#f43f5e";
      const xCenter = padLeft + i * stepX + stepX / 2;

      const yHigh = priceToY(high);
      const yLow = priceToY(low);
      const yOpen = priceToY(open);
      const yClose = priceToY(close);

      // Wick
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(xCenter, yHigh);
      ctx.lineTo(xCenter, yLow);
      ctx.stroke();

      // Body
      const top = Math.min(yOpen, yClose);
      const h = Math.max(1.5, Math.abs(yClose - yOpen));
      ctx.fillStyle = color;
      ctx.fillRect(xCenter - bodyW / 2, top, bodyW, h);
    });

    // Draw optional SL / TP lines on the exact same priceToY scale
    const drawOverlayLine = (price: number | null | undefined, label: string, color: string) => {
      if (typeof price !== "number" || !Number.isFinite(price)) return;
      const y = priceToY(price);
      if (y < padTop || y > padTop + plotH) return;
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.fillRect(padLeft + 8, y - 9, 118, 18);
      ctx.fillStyle = "#0b0f19";
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${label} ${price.toFixed(2)}`, padLeft + 14, y);
      ctx.restore();
    };

    drawOverlayLine(slPrice, "SL", "#fb7185");
    drawOverlayLine(tpPrice, "TP", "#34d399");

    // Draw open position entry lines if passed
    positions.forEach((pos) => {
      const ep = Number(pos.entryPrice ?? pos.price);
      if (!Number.isFinite(ep)) return;
      const side = String(pos.side || "BUY").toUpperCase();
      drawOverlayLine(ep, side, side === "SELL" ? "#f43f5e" : "#22c55e");
    });

    // Subtle LIGHT WHITE DASHED live running price line + right-axis pill
    if (Number.isFinite(livePrice)) {
      const yLive = priceToY(livePrice);
      const yClamped = Math.max(padTop + 10, Math.min(padTop + plotH - 10, yLive));

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.moveTo(padLeft, yClamped);
      ctx.lineTo(padLeft + plotW, yClamped);
      ctx.stroke();
      ctx.setLineDash([]);

      // Right-axis live price pill
      const pillText = livePrice.toFixed(2);
      ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      const pillW = Math.max(70, ctx.measureText(pillText).width + 12);
      ctx.fillStyle = "rgba(241, 245, 249, 0.92)";
      ctx.fillRect(padLeft + plotW + 2, yClamped - 10, pillW, 20);
      ctx.fillStyle = "#0b0f19";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(pillText, padLeft + plotW + 8, yClamped);
      ctx.restore();
    }

    // Bottom time labels (start & end of visible window)
    const fmtTime = (t: number | string) => {
      const d = typeof t === "number" ? new Date(t > 1e12 ? t : t * 1000) : new Date(t);
      if (Number.isNaN(d.getTime())) return String(t);
      return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    };
    ctx.fillStyle = "#64748b";
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textBaseline = "bottom";
    ctx.textAlign = "left";
    ctx.fillText(fmtTime(bars[0].time), padLeft + 4, height - 6);
    ctx.textAlign = "right";
    ctx.fillText(fmtTime(bars[bars.length - 1].time), padLeft + plotW - 4, height - 6);

    // Crosshair hover
    if (hoverInfo && hoverInfo.x >= padLeft && hoverInfo.x <= padLeft + plotW) {
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hoverInfo.x, padTop);
      ctx.lineTo(hoverInfo.x, padTop + plotH);
      ctx.moveTo(padLeft, hoverInfo.y);
      ctx.lineTo(padLeft + plotW, hoverInfo.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Hover price tag
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(padLeft + plotW + 2, hoverInfo.y - 9, 70, 18);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(hoverInfo.price.toFixed(2), padLeft + plotW + 7, hoverInfo.y);
      ctx.restore();
    }
  }, [width, height, view, livePrice, slPrice, tpPrice, positions, hoverInfo]);

  const activeBar = hoverInfo?.bar || (candles.length ? candles[candles.length - 1] : null);
  const shownClose = hoverInfo?.bar
    ? Number(hoverInfo.bar.close)
    : Number.isFinite(livePrice)
    ? livePrice
    : Number(activeBar?.close || 0);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setVisibleCount((prev) => {
      const next = e.deltaY > 0 ? prev + 8 : prev - 8;
      return Math.max(15, Math.min(250, next));
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (dragRef.current.active) {
      const dx = x - dragRef.current.startX;
      const barsShift = Math.round(dx / 8);
      setRightOffset(Math.max(0, Math.min(view.maxOffset, dragRef.current.startOffset + barsShift)));
      return;
    }

    const padLeft = 8;
    const padRight = 82;
    const padTop = 18;
    const padBottom = 26;
    const plotW = Math.max(120, width - padLeft - padRight);
    const plotH = Math.max(100, height - padTop - padBottom);
    const bars = view.slice;
    if (!bars.length) return;

    let rawMin = Math.min(...bars.map((b) => Number(b.low)));
    let rawMax = Math.max(...bars.map((b) => Number(b.high)));
    if (Number.isFinite(livePrice) && view.clampedOffset === 0) {
      rawMin = Math.min(rawMin, livePrice);
      rawMax = Math.max(rawMax, livePrice);
    }
    const span = Math.max(1e-6, rawMax - rawMin);
    const minP = rawMin - span * 0.08;
    const maxP = rawMax + span * 0.08;

    const ratio = Math.max(0, Math.min(1, (y - padTop) / plotH));
    const price = maxP - ratio * (maxP - minP);
    const idx = Math.max(0, Math.min(bars.length - 1, Math.floor(((x - padLeft) / plotW) * bars.length)));

    setHoverInfo({ x, y, price, bar: bars[idx] || null });
  };

  return (
    <div ref={containerRef} className="w-full space-y-2">
      {/* Top compact OHLC + Live Price bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-white">{symbol}</span>
          {Number.isFinite(livePrice) && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-white font-bold">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {livePrice.toFixed(2)}
            </span>
          )}
          {activeBar && (
            <span className="text-slate-400">
              O:{Number(activeBar.open).toFixed(2)} H:{Number(activeBar.high).toFixed(2)} L:
              {Number(activeBar.low).toFixed(2)} C:{shownClose.toFixed(2)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.max(15, v - 12))}
            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            Zoom +
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.min(250, v + 12))}
            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            Zoom - ({candles.length} bars)
          </button>
          <button
            type="button"
            onClick={() => setRightOffset(0)}
            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            Latest
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b0f19]">
        <canvas
          ref={canvasRef}
          className="block w-full cursor-crosshair"
          onWheel={handleWheel}
          onMouseDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            dragRef.current = {
              active: true,
              startX: e.clientX - rect.left,
              startOffset: view.clampedOffset,
            };
          }}
          onMouseUp={() => {
            dragRef.current.active = false;
          }}
          onMouseLeave={() => {
            dragRef.current.active = false;
            setHoverInfo(null);
          }}
          onMouseMove={handleMouseMove}
        />
      </div>
    </div>
  );
}

export { LightweightTradingChart };
