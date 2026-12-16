"use client";

import React, { useEffect, useRef, useState } from "react";
import { CandleBar } from "@/data/marketFeed";

interface Props {
  candles: CandleBar[];
  slPrice: number | null;
  tpPrice: number | null;
  onChangeSlTp: (nextSl: number | null, nextTp: number | null) => void;
  previewSide: "BUY" | "SELL";
  previewLots: number;
  contractSize: number;
}

export function LightweightTradingChart({
  candles,
  slPrice,
  tpPrice,
  onChangeSlTp,
  previewSide,
  previewLots,
  contractSize,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(110);
  const [rightOffset, setRightOffset] = useState<number>(0);
  const [clickMode, setClickMode] = useState<"inspect" | "sl" | "tp">("inspect");
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    price: number;
    candle?: CandleBar;
  } | null>(null);
  const [dragState, setDragState] = useState<{
    mode: "pan" | "sl" | "tp" | null;
    startX: number;
    startY: number;
    startOffset: number;
    moved: boolean;
  }>({ mode: null, startX: 0, startY: 0, startOffset: 0, moved: false });

  const lastCandle = candles[candles.length - 1];
  const refPrice = lastCandle?.close || 100;

  const getPriceBounds = () => {
    const total = candles.length;
    if (total === 0) return { minP: 0, maxP: 1, slice: [] as CandleBar[] };
    const endIdx = Math.max(1, Math.min(total, total - rightOffset));
    const startIdx = Math.max(0, endIdx - visibleCount);
    const slice = candles.slice(startIdx, endIdx);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of slice) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    if (slPrice !== null) {
      minP = Math.min(minP, slPrice);
      maxP = Math.max(maxP, slPrice);
    }
    if (tpPrice !== null) {
      minP = Math.min(minP, tpPrice);
      maxP = Math.max(maxP, tpPrice);
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP) || minP === maxP) {
      minP = refPrice * 0.99;
      maxP = refPrice * 1.01;
    }
    const pad = (maxP - minP) * 0.08;
    return { minP: minP - pad, maxP: maxP + pad, slice };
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

    const plotW = Math.max(120, width - 68);
    const plotH = Math.max(80, height - 28);
    const { minP, maxP, slice } = getPriceBounds();
    const priceRange = Math.max(0.0001, maxP - minP);

    const yFromPrice = (p: number) => {
      const ratio = (maxP - p) / priceRange;
      return 12 + ratio * Math.max(20, plotH - 12);
    };

    // Grid & Price Axis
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

    // Candles (No Indicators)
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

    // Time axis label at bottom
    if (slice.length > 0) {
      const firstT = new Date(slice[0].time * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const lastT = new Date(slice[slice.length - 1].time * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      ctx.fillStyle = "#64748B";
      ctx.font = "10px monospace";
      ctx.fillText(firstT, 8, height - 6);
      ctx.fillText(lastT, Math.max(90, plotW - 42), height - 6);
    }

    // SL Line
    if (slPrice !== null) {
      const ySl = yFromPrice(slPrice);
      const estLoss =
        (previewSide === "BUY" ? slPrice - refPrice : refPrice - slPrice) * previewLots * contractSize;
      ctx.strokeStyle = "#F43F5E";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, ySl);
      ctx.lineTo(plotW, ySl);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#F43F5E";
      ctx.fillRect(8, ySl - 18, 180, 16);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 10px monospace";
      ctx.fillText(`SL ${slPrice.toFixed(2)} (${estLoss >= 0 ? "+" : ""}${estLoss.toFixed(1)})`, 12, ySl - 6);
    }

    // TP Line
    if (tpPrice !== null) {
      const yTp = yFromPrice(tpPrice);
      const estGain =
        (previewSide === "BUY" ? tpPrice - refPrice : refPrice - tpPrice) * previewLots * contractSize;
      ctx.strokeStyle = "#10B981";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, yTp);
      ctx.lineTo(plotW, yTp);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#10B981";
      ctx.fillRect(8, yTp + 2, 180, 16);
      ctx.fillStyle = "#042F2E";
      ctx.font = "bold 10px monospace";
      ctx.fillText(`TP ${tpPrice.toFixed(2)} (${estGain >= 0 ? "+" : ""}${estGain.toFixed(1)})`, 12, yTp + 14);
    }

    // Crosshair on hover/click
    if (hoverInfo && hoverInfo.x <= plotW && hoverInfo.y <= plotH) {
      ctx.strokeStyle = "rgba(226, 232, 240, 0.25)";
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
      ctx.fillRect(plotW + 2, hoverInfo.y - 9, 64, 18);
      ctx.fillStyle = "#F8FAFC";
      ctx.font = "bold 10px monospace";
      ctx.fillText(hoverInfo.price.toFixed(2), plotW + 6, hoverInfo.y + 3);
    }
  }, [candles, visibleCount, rightOffset, slPrice, tpPrice, previewSide, previewLots, contractSize, refPrice, hoverInfo]);

  const priceFromClientY = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return refPrice;
    const rect = canvas.getBoundingClientRect();
    const y = clientY - rect.top;
    const plotH = Math.max(80, rect.height - 28);
    const { minP, maxP } = getPriceBounds();
    const ratio = Math.max(0, Math.min(1, (y - 12) / Math.max(20, plotH - 12)));
    return Number((maxP - ratio * (maxP - minP)).toFixed(2));
  };

  const updateHoverAtClientPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const plotW = Math.max(120, rect.width - 68);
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

    if (slPrice !== null && Math.abs(y - yFromP(slPrice)) < 12) {
      setDragState({ mode: "sl", startX: e.clientX, startY: e.clientY, startOffset: rightOffset, moved: false });
      return;
    }
    if (tpPrice !== null && Math.abs(y - yFromP(tpPrice)) < 12) {
      setDragState({ mode: "tp", startX: e.clientX, startY: e.clientY, startOffset: rightOffset, moved: false });
      return;
    }
    setDragState({ mode: "pan", startX: e.clientX, startY: e.clientY, startOffset: rightOffset, moved: false });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updateHoverAtClientPos(e.clientX, e.clientY);
    if (!dragState.mode) return;

    const dx = Math.abs(e.clientX - dragState.startX);
    const dy = Math.abs(e.clientY - dragState.startY);
    const isMove = dragState.moved || dx > 4 || dy > 4;

    if (dragState.mode === "sl") {
      onChangeSlTp(priceFromClientY(e.clientY), tpPrice);
      setDragState((prev) => ({ ...prev, moved: true }));
      return;
    }
    if (dragState.mode === "tp") {
      onChangeSlTp(slPrice, priceFromClientY(e.clientY));
      setDragState((prev) => ({ ...prev, moved: true }));
      return;
    }
    const canvas = canvasRef.current;
    const plotW = Math.max(120, (canvas?.clientWidth || 720) - 68);
    const barShift = Math.round(((e.clientX - dragState.startX) / plotW) * visibleCount);
    const maxOffset = Math.max(0, candles.length - visibleCount);
    setRightOffset(Math.max(0, Math.min(maxOffset, dragState.startOffset + barShift)));
    if (isMove) setDragState((prev) => ({ ...prev, moved: true }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragState.mode) return;
    if (!dragState.moved) {
      const clickedPrice = priceFromClientY(e.clientY);
      if (clickMode === "sl") {
        onChangeSlTp(clickedPrice, tpPrice);
      } else if (clickMode === "tp") {
        onChangeSlTp(slPrice, clickedPrice);
      }
    }
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setDragState({ mode: null, startX: 0, startY: 0, startOffset: 0, moved: false });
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

  const estSlAmount =
    slPrice !== null
      ? (previewSide === "BUY" ? slPrice - refPrice : refPrice - slPrice) * previewLots * contractSize
      : null;
  const estTpAmount =
    tpPrice !== null
      ? (previewSide === "BUY" ? tpPrice - refPrice : refPrice - tpPrice) * previewLots * contractSize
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

          <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-800 ml-1">
            <button
              type="button"
              onClick={() => setClickMode("inspect")}
              className={`px-2 py-0.5 rounded-md ${
                clickMode === "inspect" ? "bg-slate-700 text-white font-semibold" : "text-slate-400"
              }`}
            >
              Inspect
            </button>
            <button
              type="button"
              onClick={() => setClickMode("sl")}
              className={`px-2 py-0.5 rounded-md ${
                clickMode === "sl" ? "bg-rose-500 text-white font-semibold" : "text-slate-400"
              }`}
            >
              Click = SL
            </button>
            <button
              type="button"
              onClick={() => setClickMode("tp")}
              className={`px-2 py-0.5 rounded-md ${
                clickMode === "tp" ? "bg-emerald-500 text-slate-950 font-semibold" : "text-slate-400"
              }`}
            >
              Click = TP
            </button>
          </div>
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
