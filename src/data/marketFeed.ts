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
  contractSize: number;
  pipSize: number;
  swapLongDaily: number;
  swapShortDaily: number;
}

export const MARKET_SYMBOLS: MarketSymbolSpec[] = [
  { symbol: "BTCUSDT", label: "BTC / USD", contractSize: 1, pipSize: 1, swapLongDaily: -1.8, swapShortDaily: -1.2 },
  { symbol: "BTCUSD", label: "BTC / USD", contractSize: 1, pipSize: 1, swapLongDaily: -1.8, swapShortDaily: -1.2 },
  { symbol: "ETHUSDT", label: "ETH / USD", contractSize: 10, pipSize: 0.1, swapLongDaily: -1.5, swapShortDaily: -1.0 },
  { symbol: "ETHUSD", label: "ETH / USD", contractSize: 10, pipSize: 0.1, swapLongDaily: -1.5, swapShortDaily: -1.0 },
  { symbol: "SOLUSDT", label: "SOL / USDT", contractSize: 100, pipSize: 0.01, swapLongDaily: -2.0, swapShortDaily: -1.4 },
  { symbol: "BNBUSDT", label: "BNB / USDT", contractSize: 20, pipSize: 0.05, swapLongDaily: -1.2, swapShortDaily: -0.9 },
  { symbol: "XAUUSD", label: "XAU / USD", contractSize: 100, pipSize: 0.01, swapLongDaily: -1.0, swapShortDaily: -0.8 },
  { symbol: "EURUSD", label: "EUR / USD", contractSize: 100000, pipSize: 0.0001, swapLongDaily: -0.6, swapShortDaily: -0.4 },
  { symbol: "GBPUSD", label: "GBP / USD", contractSize: 100000, pipSize: 0.0001, swapLongDaily: -0.7, swapShortDaily: -0.5 },
  { symbol: "US30", label: "US30", contractSize: 1, pipSize: 1, swapLongDaily: -1.5, swapShortDaily: -1.2 },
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

function seededNoise(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function generateFallbackCandles(symbol: string, tf: TimeframeKey, count = 2000): CandleBar[] {
  const stepSec = TF_SECONDS[tf];
  const baseMap: Record<string, number> = {
    BTCUSDT: 86500,
    BTCUSD: 86500,
    ETHUSDT: 3180,
    ETHUSD: 3180,
    SOLUSDT: 185,
    BNBUSDT: 640,
    XAUUSD: 2650,
    EURUSD: 1.08,
    GBPUSD: 1.27,
    US30: 39000,
  };
  let price = baseMap[symbol] || 1000;
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = nowSec - count * stepSec;
  const out: CandleBar[] = [];

  for (let i = 0; i < count; i++) {
    const t = startSec + i * stepSec;
    const n1 = seededNoise(i + symbol.length * 31) - 0.5;
    const n2 = seededNoise(i * 3 + 17) - 0.5;
    const macroWave = Math.sin(i / 65) * 0.0045 + Math.cos(i / 19) * 0.0028;
    const impulse = Math.abs(n2) > 0.44 ? n2 * 0.012 : n1 * 0.0055;
    const pctMove = macroWave * 0.25 + impulse;

    const open = Number(price.toFixed(2));
    const close = Number(Math.max(0.05, open * (1 + pctMove)).toFixed(2));

    const upperWickPct = Math.abs(n1) * 0.0045 + 0.0005;
    const lowerWickPct = Math.abs(n2) * 0.0045 + 0.0005;
    const high = Number((Math.max(open, close) * (1 + upperWickPct)).toFixed(2));
    const low = Number((Math.max(0.02, Math.min(open, close) * (1 - lowerWickPct))).toFixed(2));
    const vol = Number((180 + Math.abs(n2) * 1400 + Math.abs(Math.sin(i / 12)) * 500).toFixed(1));

    out.push({ time: t, open, high, low, close, volume: vol });
    price = close;
  }
  return out;
}

export async function fetchBiquoteCandles(
  symbol: string,
  tf: TimeframeKey,
  limit = 300
): Promise<CandleBar[]> {
  try {
    const res = await fetch(
      `/api/market/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(tf)}&limit=${limit}`,
      { cache: "no-store" }
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.candles)) return [];
    return data.candles.map((c: any) => ({
      time: Number(c.time),
      open: Number(c.open),
      high: Number(c.high),
      low: Number(c.low),
      close: Number(c.close),
      volume: Number(c.volume ?? 0),
    }));
  } catch {
    return [];
  }
}

export async function fetchHistoricalCandles(
  symbol: string,
  tf: TimeframeKey,
  limit = 2000
): Promise<CandleBar[]> {
  const clampedLimit = Math.max(50, Math.min(1000, limit));
  const binanceSymbol = symbol === "BTCUSD" ? "BTCUSDT" : symbol === "ETHUSD" ? "ETHUSDT" : symbol;

  const biquoteSymbols = ["XAUUSD", "EURUSD", "GBPUSD", "US30"];
  if (biquoteSymbols.includes(symbol)) {
    const biq = await fetchBiquoteCandles(symbol, tf, clampedLimit);
    if (biq.length > 0) return biq;
    return generateFallbackCandles(symbol, tf, clampedLimit);
  }
  const interval = TF_BINANCE_INTERVAL[tf];
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=${binanceSymbol}&interval=${interval}&limit=${clampedLimit}`,
      { cache: "no-store" }
    );
    if (!res.ok) return generateFallbackCandles(symbol, tf, clampedLimit);
    const rows = (await res.json()) as unknown[];
    if (!Array.isArray(rows) || rows.length === 0) {
      return generateFallbackCandles(symbol, tf, clampedLimit);
    }
    const parsed: CandleBar[] = rows.map((r) => {
      const arr = r as (string | number)[];
      return {
        time: Math.floor(Number(arr[0]) / 1000),
        open: Number(arr[1]),
        high: Number(arr[2]),
        low: Number(arr[3]),
        close: Number(arr[4]),
        volume: Number(arr[5]),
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


