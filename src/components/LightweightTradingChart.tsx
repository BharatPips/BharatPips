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
  const [visibleCount, setVisibleCount] = useState<number>(120);
  const [rightOffset, setRightOffset] = useState<number>(0);
  const [dragState, setDragState] = useState<{
    mode: "pan" | "sl" | "tp" | null;
    startX: number;
    startY: number;
    startOffset: number;
  }>({ mode: null, startX: 0, startY: 0, startOffset: 0 });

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
    const height = canvas.clientHeight || 360;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#0B0E14";
    ctx.fillRect(0, 0, width, height);

    const plotW = width - 64;
    const plotH = height - 24;
    const { minP, maxP, slice } = getPriceBounds();
    const priceRange = Math.max(0.0001, maxP - minP);

    const yFromPrice = (p: number) => {
      const ratio = (maxP - p) / priceRange;
      return 12 + ratio * Math.max(20, plotH - 12);
    };

    ctx.strokeStyle = "rgba(148, 163, 184, 0.09)";
    ctx.lineWidth = 1;
    ctx.font = "11px monospace";
    ctx.fillStyle = "#94A3B8";
    for (let i = 0; i <= 4; i++) {
      const y = 12 + (i / 4) * Math.max(20, plotH - 12);
      const pVal = maxP - (i / 4) * priceRange;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
      ctx.fillText(pVal.toFixed(2), plotW + 6, y + 4);
    }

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
      ctx.fillRect(8, ySl - 18, 175, 16);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 10px monospace";
      ctx.fillText(`SL ${slPrice.toFixed(2)} (${estLoss >= 0 ? "+" : ""}${estLoss.toFixed(1)})`, 12, ySl - 6);
    }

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
      ctx.fillRect(8, yTp + 2, 175, 16);
      ctx.fillStyle = "#042F2E";
      ctx.font = "bold 10px monospace";
      ctx.fillText(`TP ${tpPrice.toFixed(2)} (${estGain >= 0 ? "+" : ""}${estGain.toFixed(1)})`, 12, yTp + 14);
    }
  }, [candles, visibleCount, rightOffset, slPrice, tpPrice, previewSide, previewLots, contractSize, refPrice]);

  const priceFromClientY = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return refPrice;
    const rect = canvas.getBoundingClientRect();
    const y = clientY - rect.top;
    const plotH = rect.height - 24;
    const { minP, maxP } = getPriceBounds();
    const ratio = Math.max(0, Math.min(1, (y - 12) / Math.max(20, plotH - 12)));
    return Number((maxP - ratio * (maxP - minP)).toFixed(2));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const { minP, maxP } = getPriceBounds();
    const plotH = rect.height - 24;
    const yFromP = (p: number) => 12 + ((maxP - p) / Math.max(0.0001, maxP - minP)) * Math.max(20, plotH - 12);

    if (slPrice !== null && Math.abs(y - yFromP(slPrice)) < 12) {
      setDragState({ mode: "sl", startX: e.clientX, startY: e.clientY, startOffset: rightOffset });
      return;
    }
    if (tpPrice !== null && Math.abs(y - yFromP(tpPrice)) < 12) {
      setDragState({ mode: "tp", startX: e.clientX, startY: e.clientY, startOffset: rightOffset });
      return;
    }
    setDragState({ mode: "pan", startX: e.clientX, startY: e.clientY, startOffset: rightOffset });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragState.mode) return;
    if (dragState.mode === "sl") {
      onChangeSlTp(priceFromClientY(e.clientY), tpPrice);
      return;
    }
    if (dragState.mode === "tp") {
      onChangeSlTp(slPrice, priceFromClientY(e.clientY));
      return;
    }
    const canvas = canvasRef.current;
    const plotW = Math.max(100, (canvas?.clientWidth || 720) - 64);
    const deltaX = e.clientX - dragState.startX;
    const barShift = Math.round((deltaX / plotW) * visibleCount);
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
      setDragState({ mode: null, startX: 0, startY: 0, startOffset: 0 });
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.max(30, Math.round(v * 0.75)))}
            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
          >
            Zoom +
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.min(2000, Math.round(v * 1.35)))}
            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
          >
            Zoom - (Max 2000)
          </button>
          <button
            type="button"
            onClick={() => setRightOffset(0)}
            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
          >
            Latest
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
          {estSlAmount !== null && (
            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
              SL Est: {estSlAmount >= 0 ? `+${estSlAmount.toFixed(2)}` : estSlAmount.toFixed(2)}
            </span>
          )}
          {estTpAmount !== null && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              TP Est: {estTpAmount >= 0 ? `+${estTpAmount.toFixed(2)}` : estTpAmount.toFixed(2)}
            </span>
          )}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-full h-80 rounded-xl border border-slate-800 touch-none cursor-crosshair"
      />
    </div>
  );
}
