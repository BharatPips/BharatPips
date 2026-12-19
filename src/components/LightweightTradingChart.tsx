"use client";

import React, { useEffect, useRef, useState } from "react";
import { CandleBar } from "@/data/marketFeed";

export interface ChartPositionMarker {
  id: string;
  side: "BUY" | "SELL";
  lots: number;
  entryPrice: number;
  livePnl: number;
}

interface Props {
  candles: CandleBar[];
  slPrice: number | null;
  tpPrice: number | null;
  onChangeSlTp: (nextSl: number | null, nextTp: number | null) => void;
  previewSide: "BUY" | "SELL";
  previewLots: number;
  contractSize: number;
  openPositions: ChartPositionMarker[];
}

export function LightweightTradingChart({
  candles,
  slPrice,
  tpPrice,
  onChangeSlTp,
  previewSide,
  previewLots,
  contractSize,
  openPositions,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(110);
  const [rightOffset, setRightOffset] = useState<number>(0);
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    price: number;
    candle?: CandleBar;
  } | null>(null);
  const [dragState, setDragState] = useState<{
    mode: "pan" | "sl" | "tp" | null;
    startX: number;
    startOffset: number;
  }>({ mode: null, startX: 0, startOffset: 0 });

  const lastCandle = candles[candles.length - 1];
  const refPrice = lastCandle?.close && lastCandle.close > 0 ? lastCandle.close : 100;

  const sanitizePrice = (p: number | null) => {
    if (p === null || !Number.isFinite(p) || p <= 0) return null;
    return Number(p.toFixed(2));
  };

  const cleanSl = sanitizePrice(slPrice);
  const cleanTp = sanitizePrice(tpPrice);

  const getPriceBounds = () => {
    const total = candles.length;
    if (total === 0) return { minP: refPrice * 0.98, maxP: refPrice * 1.02, slice: [] as CandleBar[] };
    const endIdx = Math.max(1, Math.min(total, total - rightOffset));
    const startIdx = Math.max(0, endIdx - visibleCount);
    const slice = candles.slice(startIdx, endIdx);

    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of slice) {
      if (c.low > 0 && c.low < minP) minP = c.low;
      if (c.high > 0 && c.high > maxP) maxP = c.high;
    }

    for (const pos of openPositions) {
      if (pos.entryPrice > 0) {
        minP = Math.min(minP, pos.entryPrice);
        maxP = Math.max(maxP, pos.entryPrice);
      }
    }

    // Keep SL/TP inside visible range only if reasonably close to market price
    if (cleanSl !== null && cleanSl > refPrice * 0.25 && cleanSl < refPrice * 2.5) {
      minP = Math.min(minP, cleanSl);
      maxP = Math.max(maxP, cleanSl);
    }
    if (cleanTp !== null && cleanTp > refPrice * 0.25 && cleanTp < refPrice * 2.5) {
      minP = Math.min(minP, cleanTp);
      maxP = Math.max(maxP, cleanTp);
    }

    if (!Number.isFinite(minP) || !Number.isFinite(maxP) || minP <= 0 || maxP <= minP) {
      minP = refPrice * 0.985;
      maxP = refPrice * 1.015;
    }

    const pad = (maxP - minP) * 0.1;
    return { minP: Math.max(0.01, minP - pad), maxP: maxP + pad, slice };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const width = canvas.clientWidth || 720;
    const height = canvas.clientHeight || 380;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#0B0E14";
    ctx.fillRect(0, 0, width, height);

    const plotW = Math.max(120, width - 72);
    const plotH = Math.max(80, height - 28);
    const { minP, maxP, slice } = getPriceBounds();
    const priceRange = Math.max(0.0001, maxP - minP);

    const yFromPrice = (p: number) => {
      const ratio = (maxP - p) / priceRange;
      return 12 + ratio * Math.max(20, plotH - 12);
    };

    // Price Grid & Axis
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    ctx.font = "11px monospace";
    ctx.fillStyle = "#94A3B8";
    for (let i = 0; i <= 5; i++) {
      const y = 12 + (i / 5) * Math.max(20, plotH - 12);
      const pVal = maxP - (i / 5) * priceRange;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
      ctx.fillText(pVal.toFixed(2), plotW + 6, y + 4);
    }

    // Candles (Clean, indicator-free)
    const count = Math.max(1, slice.length);
    const stepX = plotW / count;
    const bodyW = Math.max(2, Math.min(14, stepX * 0.68));

    slice.forEach((c, idx) => {
      const xCenter = idx * stepX + stepX / 2;
      const isBull = c.close >= c.open;
      const color = isBull ? "#10B981" : "#F43F5E";

      const yHigh = yFromPrice(c.high);
      const yLow = yFromPrice(c.low);
      const yOpen = yFromPrice(c.open);
      const yClose = yFromPrice(c.close);

      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xCenter, yHigh);
      ctx.lineTo(xCenter, yLow);
      ctx.stroke();

      ctx.fillStyle = color;
      const top = Math.min(yOpen, yClose);
      const h = Math.max(1.5, Math.abs(yClose - yOpen));
      ctx.fillRect(xCenter - bodyW / 2, top, bodyW, h);
    });

    // Time Axis
    if (slice.length > 0) {
      const firstT = new Date(slice[0].time * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const lastT = new Date(slice[slice.length - 1].time * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      ctx.fillStyle = "#64748B";
      ctx.font = "10px monospace";
      ctx.fillText(firstT, 8, height - 6);
      ctx.fillText(lastT, Math.max(90, plotW - 42), height - 6);
    }

    // Live Open Position Lines on Chart
    for (const pos of openPositions) {
      if (pos.entryPrice < minP || pos.entryPrice > maxP) continue;
      const yPos = yFromPrice(pos.entryPrice);
      const isProfit = pos.livePnl >= 0;
      const lineColor = isProfit ? "#10B981" : "#F43F5E";

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, yPos);
      ctx.lineTo(plotW, yPos);
      ctx.stroke();

      const tagText = `${pos.side} ${pos.lots}L • ${isProfit ? "+" : ""}${pos.livePnl.toFixed(2)}`;
      ctx.fillStyle = lineColor;
      ctx.fillRect(8, yPos - 10, 156, 20);
      ctx.fillStyle = "#06110D";
      ctx.font = "bold 10px monospace";
      ctx.fillText(tagText, 12, yPos + 3);
    }

    // Draggable SL Line
    if (cleanSl !== null && cleanSl >= minP && cleanSl <= maxP) {
      const ySl = yFromPrice(cleanSl);
      const estLoss = (previewSide === "BUY" ? cleanSl - refPrice : refPrice - cleanSl) * previewLots * contractSize;
      ctx.strokeStyle = "#F43F5E";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, ySl);
      ctx.lineTo(plotW, ySl);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#F43F5E";
      ctx.fillRect(Math.max(8, plotW - 188), ySl - 10, 182, 20);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 10px monospace";
      ctx.fillText(
        `SL ${cleanSl.toFixed(2)} (${estLoss >= 0 ? "+" : ""}${estLoss.toFixed(1)})`,
        Math.max(12, plotW - 184),
        ySl + 3
      );
    }

    // Draggable TP Line
    if (cleanTp !== null && cleanTp >= minP && cleanTp <= maxP) {
      const yTp = yFromPrice(cleanTp);
      const estGain = (previewSide === "BUY" ? cleanTp - refPrice : refPrice - cleanTp) * previewLots * contractSize;
      ctx.strokeStyle = "#10B981";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, yTp);
      ctx.lineTo(plotW, yTp);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#10B981";
      ctx.fillRect(Math.max(8, plotW - 188), yTp - 10, 182, 20);
      ctx.fillStyle = "#042F2E";
      ctx.font = "bold 10px monospace";
      ctx.fillText(
        `TP ${cleanTp.toFixed(2)} (${estGain >= 0 ? "+" : ""}${estGain.toFixed(1)})`,
        Math.max(12, plotW - 184),
        yTp + 3
      );
    }

    // Crosshair on hover
    if (hoverInfo && hoverInfo.x <= plotW && hoverInfo.y <= plotH) {
      ctx.strokeStyle = "rgba(226, 232, 240, 0.22)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hoverInfo.x, 0);
      ctx.lineTo(hoverInfo.x, plotH);
      ctx.moveTo(0, hoverInfo.y);
      ctx.lineTo(plotW, hoverInfo.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#1E293B";
      ctx.fillRect(plotW + 2, hoverInfo.y - 9, 68, 18);
      // bharatpips-live-price-line: white dashed line synced with live running price
      try {
        const __list = Array.isArray(candles) ? candles : [];
        const __last = __list.length ? __list[__list.length - 1] : null;
        const __live = Number(
          typeof props !== 'undefined' && typeof (props as any).livePrice === 'number' && Number.isFinite((props as any).livePrice)
            ? (props as any).livePrice
            : (__last ? __last.close : NaN)
        );
        const __plotRight = typeof plotW === 'number' ? plotW : Math.max(60, width - 76);
        const __vis = __list.slice(-80);
        const __rawMin = __vis.length ? Math.min(...__vis.map((c) => Number(c.low))) : __live;
        const __rawMax = __vis.length ? Math.max(...__vis.map((c) => Number(c.high))) : __live;
        const __pad = Math.max((__rawMax - __rawMin) * 0.08, 1);
        const __minP = __rawMin - __pad;
        const __maxP = __rawMax + __pad;
        const __topP = 16;
        const __botP = 28;
        const __plotH = Math.max(40, height - __topP - __botP);
        const __yLive = Number.isFinite(__live) ? __topP + ((__maxP - __live) / Math.max(1e-9, __maxP - __minP)) * __plotH : NaN;
        if (Number.isFinite(__live) && Number.isFinite(__yLive)) {
          const __yClamped = Math.max(10, Math.min(height - 10, __yLive));
          ctx.save();
          ctx.setLineDash([6, 4]);
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(0, __yClamped);
          ctx.lineTo(__plotRight, __yClamped);
          ctx.stroke();
          ctx.setLineDash([]);

          const __txt = __live.toFixed(2);
          ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
          const __bw = Math.max(70, ctx.measureText(__txt).width + 12);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(__plotRight + 2, __yClamped - 10, __bw, 20);
          ctx.fillStyle = '#0b101b';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(__txt, __plotRight + 7, __yClamped);
          ctx.restore();
        }
      } catch {}

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "bold 10px monospace";
      ctx.fillText(hoverInfo.price.toFixed(2), plotW + 6, hoverInfo.y + 3);
    }
  }, [candles, visibleCount, rightOffset, cleanSl, cleanTp, previewSide, previewLots, contractSize, refPrice, hoverInfo, openPositions]);

  const priceFromClientY = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return refPrice;
    const rect = canvas.getBoundingClientRect();
    const y = clientY - rect.top;
    const plotH = Math.max(80, rect.height - 28);
    const { minP, maxP } = getPriceBounds();
    const ratio = Math.max(0, Math.min(1, (y - 12) / Math.max(20, plotH - 12)));
    return Number(Math.max(0.01, maxP - ratio * (maxP - minP)).toFixed(2));
  };

  const updateHoverAtClientPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const plotW = Math.max(120, rect.width - 72);
    const { slice } = getPriceBounds();
    const idx = Math.max(0, Math.min(slice.length - 1, Math.floor((x / Math.max(1, plotW)) * slice.length)));
    setHoverInfo({
      x,
      y,
      price: priceFromClientY(clientY),
      candle: slice[idx],
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.focus();
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const { minP, maxP } = getPriceBounds();
    const plotH = Math.max(80, rect.height - 28);
    const yFromP = (p: number) => 12 + ((maxP - p) / Math.max(0.0001, maxP - minP)) * Math.max(20, plotH - 12);

    updateHoverAtClientPos(e.clientX, e.clientY);

    if (cleanSl !== null && Math.abs(y - yFromP(cleanSl)) < 14) {
      setDragState({ mode: "sl", startX: e.clientX, startOffset: rightOffset });
      return;
    }
    if (cleanTp !== null && Math.abs(y - yFromP(cleanTp)) < 14) {
      setDragState({ mode: "tp", startX: e.clientX, startOffset: rightOffset });
      return;
    }
    setDragState({ mode: "pan", startX: e.clientX, startOffset: rightOffset });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updateHoverAtClientPos(e.clientX, e.clientY);
    if (!dragState.mode) return;

    if (dragState.mode === "sl") {
      onChangeSlTp(priceFromClientY(e.clientY), cleanTp);
      return;
    }
    if (dragState.mode === "tp") {
      onChangeSlTp(cleanSl, priceFromClientY(e.clientY));
      return;
    }
    const canvas = canvasRef.current;
    const plotW = Math.max(120, (canvas?.clientWidth || 720) - 72);
    const barShift = Math.round(((e.clientX - dragState.startX) / plotW) * visibleCount);
    const maxOffset = Math.max(0, candles.length - visibleCount);
    setRightOffset(Math.max(0, Math.min(maxOffset, dragState.startOffset + barShift)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragState.mode) {
      try {
        canvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setDragState({ mode: null, startX: 0, startOffset: 0 });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      setVisibleCount((v) => Math.max(25, Math.round(v * 0.85)));
    } else {
      setVisibleCount((v) => Math.min(2000, Math.round(v * 1.18)));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const maxOffset = Math.max(0, candles.length - visibleCount);
    const step = Math.max(1, Math.round(visibleCount * 0.1));
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setRightOffset((prev) => Math.min(maxOffset, prev + step));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setRightOffset((prev) => Math.max(0, prev - step));
    } else if (e.key === "ArrowUp" || e.key === "+" || e.key === "=") {
      e.preventDefault();
      setVisibleCount((v) => Math.max(25, Math.round(v * 0.85)));
    } else if (e.key === "ArrowDown" || e.key === "-") {
      e.preventDefault();
      setVisibleCount((v) => Math.min(2000, Math.round(v * 1.18)));
    } else if (e.key === "0" || e.key === "Home") {
      e.preventDefault();
      setRightOffset(0);
    }
  };

  const addDefaultSl = () => {
    const defaultSl = previewSide === "BUY" ? refPrice * 0.994 : refPrice * 1.006;
    onChangeSlTp(Number(defaultSl.toFixed(2)), cleanTp);
  };

  const addDefaultTp = () => {
    const defaultTp = previewSide === "BUY" ? refPrice * 1.008 : refPrice * 0.992;
    onChangeSlTp(cleanSl, Number(defaultTp.toFixed(2)));
  };

  const estSlAmount =
    cleanSl !== null
      ? (previewSide === "BUY" ? cleanSl - refPrice : refPrice - cleanSl) * previewLots * contractSize
      : null;
  const estTpAmount =
    cleanTp !== null
      ? (previewSide === "BUY" ? cleanTp - refPrice : refPrice - cleanTp) * previewLots * contractSize
      : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.max(25, Math.round(v * 0.8)))}
            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
          >
            Zoom +
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.min(2000, Math.round(v * 1.25)))}
            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
          >
            Zoom - ({candles.length} bars)
          </button>
          <button
            type="button"
            onClick={() => setRightOffset(0)}
            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
          >
            Latest
          </button>

          {cleanSl === null ? (
            <button
              type="button"
              onClick={addDefaultSl}
              className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 font-semibold hover:bg-rose-500/25"
            >
              + SL Line
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChangeSlTp(null, cleanTp)}
              className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-200 font-semibold hover:bg-rose-500/30"
            >
              × SL
            </button>
          )}

          {cleanTp === null ? (
            <button
              type="button"
              onClick={addDefaultTp}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold hover:bg-emerald-500/25"
            >
              + TP Line
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChangeSlTp(cleanSl, null)}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-semibold hover:bg-emerald-500/30"
            >
              × TP
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
          {hoverInfo?.candle && (
            <span className="text-slate-400">
              O:{hoverInfo.candle.open} H:{hoverInfo.candle.high} L:{hoverInfo.candle.low} C:{hoverInfo.candle.close}
            </span>
          )}
          {estSlAmount !== null && (
            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
              SL: {estSlAmount >= 0 ? `+${estSlAmount.toFixed(2)}` : estSlAmount.toFixed(2)}
            </span>
          )}
          {estTpAmount !== null && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              TP: {estTpAmount >= 0 ? `+${estTpAmount.toFixed(2)}` : estTpAmount.toFixed(2)}
            </span>
          )}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        className="w-full h-80 rounded-xl border border-slate-800 touch-none cursor-crosshair focus:outline-none focus:border-emerald-500/60"
      />
    </div>
  );
}
