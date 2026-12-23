'use client';

import React, { useMemo } from 'react';

interface Props {
  symbol: string;
  prices: number[];
  stopLoss?: number | null;
  takeProfit?: number | null;
}

export function BattleLiveChart({ symbol, prices, stopLoss, takeProfit }: Props) {
  const { pathD, lastPrice, minP, maxP, deltaPct } = useMemo(() => {
    const series = prices.length >= 2 ? prices : [2648, 2650];
    const extraLevels = [
      ...(typeof stopLoss === 'number' && stopLoss > 0 ? [stopLoss] : []),
      ...(typeof takeProfit === 'number' && takeProfit > 0 ? [takeProfit] : []),
    ];
    const all = [...series, ...extraLevels];
    const minVal = Math.min(...all);
    const maxVal = Math.max(...all);
    const span = Math.max(0.0001, maxVal - minVal);
    const w = 640;
    const h = 210;

    const d = series
      .map((p, i) => {
        const x = (i / Math.max(1, series.length - 1)) * w;
        const y = h - ((p - minVal) / span) * (h - 24) - 12;
        return (i === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y.toFixed(1);
      })
      .join(' ');

    const first = series[0];
    const last = series[series.length - 1];
    const pct = first > 0 ? ((last - first) / first) * 100 : 0;
    return { pathD: d, lastPrice: last, minP: minVal, maxP: maxVal, deltaPct: pct };
  }, [prices, stopLoss, takeProfit]);

  const toY = (val: number) => {
    const span = Math.max(0.0001, maxP - minP);
    return 210 - ((val - minP) / span) * (210 - 24) - 12;
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#090d16] p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-black text-white">{symbol}</span>
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">LIVE FEED</span>
        </div>
        <div className="font-mono">
          <span className="font-bold text-white">{lastPrice.toFixed(2)}</span>{' '}
          <span className={deltaPct >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
            ({deltaPct >= 0 ? '+' : ''}{deltaPct.toFixed(2)}%)
          </span>
        </div>
      </div>
      <svg viewBox="0 0 640 210" className="h-48 w-full overflow-visible">
        <path d={pathD} fill="none" stroke="#34d399" strokeWidth="2.5" />
        {typeof stopLoss === 'number' && stopLoss > 0 && (
          <line x1="0" x2="640" y1={toY(stopLoss)} y2={toY(stopLoss)} stroke="#fb7185" strokeDasharray="5 4" strokeWidth="1.5" />
        )}
        {typeof takeProfit === 'number' && takeProfit > 0 && (
          <line x1="0" x2="640" y1={toY(takeProfit)} y2={toY(takeProfit)} stroke="#38bdf8" strokeDasharray="5 4" strokeWidth="1.5" />
        )}
      </svg>
    </div>
  );
}