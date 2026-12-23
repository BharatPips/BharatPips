'use client';

import React, { useMemo } from 'react';

interface Props {
  symbol: string;
  prices: number[];
  stopLoss?: number | null;
  takeProfit?: number | null;
}

interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
}

export function BattleLiveChart({ symbol, prices, stopLoss, takeProfit }: Props) {
  const { candles, lastPrice, minP, maxP, deltaPct, isUp } = useMemo(() => {
    const series = prices.length >= 2 ? prices : [2648, 2649, 2650];
    const bucketSize = Math.max(1, Math.ceil(series.length / 24));
    const list: Candle[] = [];

    for (let i = 0; i < series.length; i += bucketSize) {
      const slice = series.slice(i, i + bucketSize);
      const open = slice[0];
      const close = slice[slice.length - 1];
      const high = Math.max(...slice);
      const low = Math.min(...slice);
      const prevClose = list.length ? list[list.length - 1].close : open;
      list.push({
        open: prevClose,
        high: Math.max(high, prevClose, close),
        low: Math.min(low, prevClose, close),
        close,
      });
    }

    const extraLevels = [
      ...(typeof stopLoss === 'number' && stopLoss > 0 ? [stopLoss] : []),
      ...(typeof takeProfit === 'number' && takeProfit > 0 ? [takeProfit] : []),
    ];
    const allPrices = [...series, ...extraLevels];
    const rawMin = Math.min(...allPrices);
    const rawMax = Math.max(...allPrices);
    const pad = Math.max(0.0001, (rawMax - rawMin) * 0.12);
    const minVal = rawMin - pad;
    const maxVal = rawMax + pad;

    const first = series[0];
    const last = series[series.length - 1];
    const pct = first > 0 ? ((last - first) / first) * 100 : 0;

    return {
      candles: list,
      lastPrice: last,
      minP: minVal,
      maxP: maxVal,
      deltaPct: pct,
      isUp: last >= first,
    };
  }, [prices, stopLoss, takeProfit]);

  const W = 640;
  const H = 220;
  const AXIS_W = 68;
  const PLOT_W = W - AXIS_W;
  const decimals = symbol === 'EURUSD' ? 5 : 2;

  const toY = (val: number) => {
    const span = Math.max(0.0001, maxP - minP);
    return H - ((val - minP) / span) * (H - 28) - 14;
  };

  const gridLevels = [0.15, 0.35, 0.55, 0.75, 0.9].map((ratio) => {
    const p = maxP - (maxP - minP) * ratio;
    return { y: toY(p), label: p.toFixed(decimals) };
  });

  const stepW = PLOT_W / Math.max(1, candles.length);
  const bodyW = Math.max(4, Math.min(14, stepW * 0.62));

  return (
    <div className="rounded-xl border border-slate-800 bg-[#090d16] p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-black text-white">{symbol}</span>
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">CANDLE FEED</span>
        </div>
        <div className="font-mono">
          <span className="font-bold text-white">{lastPrice.toFixed(decimals)}</span>{' '}
          <span className={deltaPct >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
            ({deltaPct >= 0 ? '+' : ''}{deltaPct.toFixed(2)}%)
          </span>
        </div>
      </div>

      <svg viewBox={'0 0 ' + W + ' ' + H} className="h-52 w-full">
        {/* Horizontal Grid + Right Price Axis */}
        {gridLevels.map((g, idx) => (
          <g key={idx}>
            <line x1="0" x2={PLOT_W} y1={g.y} y2={g.y} stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
            <text x={PLOT_W + 6} y={g.y + 3} fill="#64748b" fontSize="10" fontFamily="monospace">
              {g.label}
            </text>
          </g>
        ))}

        {/* OHLC Candlesticks */}
        {candles.map((c, i) => {
          const cx = i * stepW + stepW / 2;
          const bull = c.close >= c.open;
          const color = bull ? '#10b981' : '#f43f5e';
          const yHigh = toY(c.high);
          const yLow = toY(c.low);
          const yTop = toY(Math.max(c.open, c.close));
          const yBot = toY(Math.min(c.open, c.close));
          const bodyH = Math.max(2, yBot - yTop);
          return (
            <g key={i}>
              <line x1={cx} x2={cx} y1={yHigh} y2={yLow} stroke={color} strokeWidth="1.5" />
              <rect x={cx - bodyW / 2} y={yTop} width={bodyW} height={bodyH} fill={color} rx="1" />
            </g>
          );
        })}

        {/* Current Market Price Line + Tag */}
        <line x1="0" x2={PLOT_W} y1={toY(lastPrice)} y2={toY(lastPrice)} stroke={isUp ? '#34d399' : '#fb7185'} strokeWidth="1" strokeDasharray="4 4" />
        <rect x={PLOT_W + 2} y={toY(lastPrice) - 8} width={AXIS_W - 4} height="16" rx="3" fill={isUp ? '#059669' : '#e11d48'} />
        <text x={PLOT_W + 6} y={toY(lastPrice) + 3} fill="#ffffff" fontSize="10" fontWeight="bold" fontFamily="monospace">
          {lastPrice.toFixed(decimals)}
        </text>

        {/* SL Line */}
        {typeof stopLoss === 'number' && stopLoss > 0 && (
          <g>
            <line x1="0" x2={PLOT_W} y1={toY(stopLoss)} y2={toY(stopLoss)} stroke="#fb7185" strokeDasharray="5 4" strokeWidth="1.5" />
            <text x="6" y={toY(stopLoss) - 4} fill="#fb7185" fontSize="10" fontWeight="bold" fontFamily="monospace">
              SL {stopLoss.toFixed(decimals)}
            </text>
          </g>
        )}

        {/* TP Line */}
        {typeof takeProfit === 'number' && takeProfit > 0 && (
          <g>
            <line x1="0" x2={PLOT_W} y1={toY(takeProfit)} y2={toY(takeProfit)} stroke="#38bdf8" strokeDasharray="5 4" strokeWidth="1.5" />
            <text x="6" y={toY(takeProfit) - 4} fill="#38bdf8" fontSize="10" fontWeight="bold" fontFamily="monospace">
              TP {takeProfit.toFixed(decimals)}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}