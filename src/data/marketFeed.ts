export interface CandleBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketSymbolSpec {
  symbol: string;
  label: string;
  contractSize: number; // 1:1 equal base multiplier per lot
  pipSize: number;
  swapLongDaily: number;
  swapShortDaily: number;
}

export const MARKET_SYMBOLS: MarketSymbolSpec[] = [
  { symbol: "BTCUSDT", label: "BTC / USDT", contractSize: 1, pipSize: 1, swapLongDaily: -1.8, swapShortDaily: -1.2 },
  { symbol: "ETHUSDT", label: "ETH / USDT", contractSize: 10, pipSize: 0.1, swapLongDaily: -1.5, swapShortDaily: -1.0 },
  { symbol: "SOLUSDT", label: "SOL / USDT", contractSize: 100, pipSize: 0.01, swapLongDaily: -2.0, swapShortDaily: -1.4 },
  { symbol: "BNBUSDT", label: "BNB / USDT", contractSize: 20, pipSize: 0.05, swapLongDaily: -1.2, swapShortDaily: -0.9 },
];

export type TimeframeKey = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";

const TF_SECONDS: Record<TimeframeKey, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
};

const TF_BINANCE_INTERVAL: Record<TimeframeKey, string> = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "1h": "1h",
  "4h": "4h",
  "1d": "1d",
};

function generateFallbackCandles(symbol: string, tf: TimeframeKey, count = 2000): CandleBar[] {
  const stepSec = TF_SECONDS[tf];
  const baseMap: Record<string, number> = {
    BTCUSDT: 86500,
    ETHUSDT: 3180,
    SOLUSDT: 185,
    BNBUSDT: 640,
  };
  let price = baseMap[symbol] || 1000;
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = nowSec - count * stepSec;
  const out: CandleBar[] = [];

  for (let i = 0; i < count; i++) {
    const t = startSec + i * stepSec;
    const wave = Math.sin(i * 0.045) * 0.0035 + Math.cos(i * 0.11) * 0.002;
    const open = Number(price.toFixed(2));
    const close = Number((open * (1 + wave)).toFixed(2));
    const spread = Math.max(open * 0.0018, 0.05);
    const high = Number((Math.max(open, close) + spread).toFixed(2));
    const low = Number((Math.min(open, close) - spread).toFixed(2));
    const vol = Number((120 + Math.abs(Math.sin(i * 0.23)) * 880).toFixed(1));
    out.push({ time: t, open, high, low, close, volume: vol });
    price = close;
  }
  return out;
}

export async function fetchHistoricalCandles(
  symbol: string,
  tf: TimeframeKey,
  limit = 2000
): Promise<CandleBar[]> {
  const clampedLimit = Math.max(100, Math.min(2000, limit));
  const interval = TF_BINANCE_INTERVAL[tf];
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${clampedLimit}`,
      { cache: "no-store" }
    );
    if (!res.ok) return generateFallbackCandles(symbol, tf, clampedLimit);
    const rows = (await res.json()) as unknown[];
    if (!Array.isArray(rows) || rows.length === 0) {
      return generateFallbackCandles(symbol, tf, clampedLimit);
    }
    const parsed: CandleBar[] = rows.map((r) => {
      const arr = r as (string | number)[];
      const open = Number(arr[1]);
      const high = Number(arr[2]);
      const low = Number(arr[3]);
      const close = Number(arr[4]);
      const volume = Number(arr[5]);
      return {
        time: Math.floor(Number(arr[0]) / 1000),
        open,
        high,
        low,
        close,
        volume,
      };
    });
    if (parsed.length < clampedLimit) {
      const pad = generateFallbackCandles(symbol, tf, clampedLimit - parsed.length);
      const firstTime = parsed[0]?.time || Math.floor(Date.now() / 1000);
      const stepSec = TF_SECONDS[tf];
      const shiftedPad = pad.map((c, idx) => ({
        ...c,
        time: firstTime - (pad.length - idx) * stepSec,
      }));
      return [...shiftedPad, ...parsed];
    }
    return parsed;
  } catch {
    return generateFallbackCandles(symbol, tf, clampedLimit);
  }
}

export function calcPositionPnl(
  side: "BUY" | "SELL",
  lots: number,
  entryPrice: number,
  currentPrice: number,
  contractSize: number,
  swapCost = 0
): number {
  const diff = side === "BUY" ? currentPrice - entryPrice : entryPrice - currentPrice;
  const raw = diff * lots * contractSize + swapCost;
  return Number(raw.toFixed(2));
}

export function calcSwapAmount(
  side: "BUY" | "SELL",
  lots: number,
  daysHeld: number,
  spec: MarketSymbolSpec
): number {
  const dailyRate = side === "BUY" ? spec.swapLongDaily : spec.swapShortDaily;
  return Number((dailyRate * lots * Math.max(1, daysHeld)).toFixed(2));
}
