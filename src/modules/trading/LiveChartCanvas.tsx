"use client";

import React, { useEffect, useRef, useState } from "react";
import { Candle, getPairMeta } from "@/modules/trading/marketFeed";

interface LiveChartCanvasProps {
  candles: Candle[];
  symbol: string;
  side: "BUY" | "SELL";
  lotSize: number;
  slPrice?: number;
  tpPrice?: number;
  onChangeSlTp: (nextSl?: number, nextTp?: number) => void;
}

export function LiveChartCanvas({
  candles,
  symbol,
  side,
  lotSize,
  slPrice,
  tpPrice,
  onChangeSlTp,
}: LiveChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(90);
  const [offsetRight, setOffsetRight] = useState<number>(0);
  const [draggingLine, setDraggingLine] = useState<"SL" | "TP" | null>(null);
  const isPanningRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);

  const meta = getPairMeta(symbol);
  const lastCandle = candles[candles.length - 1];
  const currentPrice = lastCandle?.close ?? meta.baseFallback;

  const getPriceRange = () => {
    const endIdx = Math.max(1, candles.length - offsetRight);
    const startIdx = Math.max(0, endIdx - visibleCount);
    const slice = candles.slice(startIdx, endIdx);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of slice) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    if (slPrice && slPrice > 0) {
      minP = Math.min(minP, slPrice);
      maxP = Math.max(maxP, slPrice);
    }
    if (tpPrice && tpPrice > 0) {
      minP = Math.min(minP, tpPrice);
      maxP = Math.max(maxP, tpPrice);
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP) || minP === maxP) {
      minP = currentPrice * 0.99;
      maxP = currentPrice * 1.01;
    }
    const pad = (maxP - minP) * 0.1;
    return { slice, minP: minP - pad, maxP: maxP + pad };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(220, Math.floor(rect.height * dpr));

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = rect.width;
    const h = rect.height;
    const rightAxisW = 68;
    const plotW = Math.max(120, w - rightAxisW);
    const plotH = Math.max(120, h - 24);

    ctx.fillStyle = "#0C1018";
    ctx.fillRect(0, 0, w, h);

    const { slice, minP, maxP } = getPriceRange();
    const priceToY = (p: number) =>
      plotH - ((p - minP) / Math.max(0.00001, maxP - minP)) * (plotH - 16) + 8;

    // Subtle horizontal grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = (plotH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();

      const gridPrice = maxP - (i / 4) * (maxP - minP);
      ctx.fillStyle = "#64748B";
      ctx.font = "10px monospace";
      ctx.fillText(gridPrice.toFixed(currentPrice < 10 ? 4 : 2), plotW + 6, y + 3);
    }

    // Candles (no indicators)
    const stepX = plotW / Math.max(1, slice.length);
    const candleW = Math.max(2, Math.min(12, stepX * 0.65));

    slice.forEach((c, idx) => {
      const x = idx * stepX + stepX * 0.5;
      const yOpen = priceToY(c.open);
      const yClose = priceToY(c.close);
      const yHigh = priceToY(c.high);
      const yLow = priceToY(c.low);
      const bullish = c.close >= c.open;
      const color = bullish ? "#10B981" : "#F43F5E";

      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, yHigh);
      ctx.lineTo(x, yLow);
      ctx.stroke();

      ctx.fillStyle = color;
      const top = Math.min(yOpen, yClose);
      const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
      ctx.fillRect(x - candleW * 0.5, top, candleW, bodyH);
    });

    // Current market price line
    const yCur = priceToY(currentPrice);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "#38BDF8";
    ctx.beginPath();
    ctx.moveTo(0, yCur);
    ctx.lineTo(plotW, yCur);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draggable SL line
    if (slPrice && slPrice > 0) {
      const ySl = priceToY(slPrice);
      const estLoss =
        side === "BUY"
          ? (slPrice - currentPrice) * lotSize * meta.contractSize
          : (currentPrice - slPrice) * lotSize * meta.contractSize;
      ctx.strokeStyle = "#F43F5E";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, ySl);
      ctx.lineTo(plotW, ySl);
      ctx.stroke();

      ctx.fillStyle = "rgba(244, 63, 94, 0.2)";
      ctx.fillRect(8, ySl - 18, 155, 16);
      ctx.fillStyle = "#FDA4AF";
      ctx.font = "bold 10px monospace";
      ctx.fillText(
        `SL ${slPrice.toFixed(currentPrice < 10 ? 4 : 2)} (${estLoss >= 0 ? "+" : ""}${estLoss.toFixed(1)})`,
        12,
        ySl - 7
      );
    }

    // Draggable TP line
    if (tpPrice && tpPrice > 0) {
      const yTp = priceToY(tpPrice);
      const estProfit =
        side === "BUY"
          ? (tpPrice - currentPrice) * lotSize * meta.contractSize
          : (currentPrice - tpPrice) * lotSize * meta.contractSize;
      ctx.strokeStyle = "#10B981";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, yTp);
      ctx.lineTo(plotW, yTp);
      ctx.stroke();

      ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
      ctx.fillRect(8, yTp + 3, 160, 16);
      ctx.fillStyle = "#6EE7B7";
      ctx.font = "bold 10px monospace";
      ctx.fillText(
        `TP ${tpPrice.toFixed(currentPrice < 10 ? 4 : 2)} (${estProfit >= 0 ? "+" : ""}${estProfit.toFixed(1)})`,
        12,
        yTp + 14
      );
    }
  }, [candles, visibleCount, offsetRight, slPrice, tpPrice, side, lotSize, currentPrice, meta.contractSize]);

  const yToPrice = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return currentPrice;
    const rect = canvas.getBoundingClientRect();
    const plotH = Math.max(120, rect.height - 24);
    const y = clientY - rect.top;
    const { minP, maxP } = getPriceRange();
    const ratio = 1 - (y - 8) / Math.max(1, plotH - 16);
    const raw = minP + Math.max(0, Math.min(1, ratio)) * (maxP - minP);
    return Number(raw.toFixed(currentPrice < 10 ? 4 : 2));
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const plotH = Math.max(120, rect.height - 24);
    const y = e.clientY - rect.top;
    const { minP, maxP } = getPriceRange();
    const priceToY = (p: number) =>
      plotH - ((p - minP) / Math.max(0.00001, maxP - minP)) * (plotH - 16) + 8;

    if (slPrice && slPrice > 0 && Math.abs(y - priceToY(slPrice)) <= 9) {
      setDraggingLine("SL");
      return;
    }
    if (tpPrice && tpPrice > 0 && Math.abs(y - priceToY(tpPrice)) <= 9) {
      setDraggingLine("TP");
      return;
    }

    isPanningRef.current = true;
    lastXRef.current = e.clientX;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (draggingLine === "SL") {
      onChangeSlTp(yToPrice(e.clientY), tpPrice);
      return;
    }
    if (draggingLine === "TP") {
      onChangeSlTp(slPrice, yToPrice(e.clientY));
      return;
    }
    if (isPanningRef.current) {
      const dx = e.clientX - lastXRef.current;
      lastXRef.current = e.clientX;
      const shift = Math.round(dx / 8);
      if (shift !== 0) {
        setOffsetRight((prev) =>
          Math.max(0, Math.min(Math.max(0, candles.length - 20), prev - shift))
        );
      }
    }
  };

  const stopInteraction = () => {
    setDraggingLine(null);
    isPanningRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 15 : -15;
    setVisibleCount((prev) => Math.max(25, Math.min(2000, prev + delta)));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>Candles: {candles.length} / 2000 • Drag SL/TP lines on chart</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.max(25, v - 25))}
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200"
          >
            Zoom +
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.min(2000, v + 25))}
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200"
          >
            Zoom -
          </button>
          <button
            type="button"
            onClick={() => setOffsetRight(0)}
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-emerald-300"
          >
            Live
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopInteraction}
        onMouseLeave={stopInteraction}
        onWheel={handleWheel}
        className="w-full h-72 sm:h-80 rounded-xl border border-slate-800 cursor-crosshair block"
      />
    </div>
  );
}
