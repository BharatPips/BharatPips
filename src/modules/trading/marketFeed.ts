export type TimeframeKey = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketPairInfo {
  symbol: string;
  label: string;
  contractSize: number;
  dailySwapRate: number;
  baseFallback: number;
}

export const MARKET_PAIRS: MarketPairInfo[] = [
  { symbol: "BTCUSDT", label: "BTC / USDT", contractSize: 1, dailySwapRate: 0.00018, baseFallback: 88500 },
  { symbol: "ETHUSDT", label: "ETH / USDT", contractSize: 10, dailySwapRate: 0.00022, baseFallback: 3120 },
  { symbol: "SOLUSDT", label: "SOL / USDT", contractSize: 50, dailySwapRate: 0.00025, baseFallback: 195 },
  { symbol: "BNBUSDT", label: "BNB / USDT", contractSize: 10, dailySwapRate: 0.00016, baseFallback: 645 },
  { symbol: "XRPUSDT", label: "XRP / USDT", contractSize: 1000, dailySwapRate: 0.0002, baseFallback: 2.35 },
];

const TF_SECONDS: Record<TimeframeKey, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
};

export function getPairMeta(symbol: string): MarketPairInfo {
  return MARKET_PAIRS.find((p) => p.symbol === symbol) || MARKET_PAIRS[0];
}

export function generateFallbackCandles(symbol: string, tf: TimeframeKey, count = 2000): Candle[] {
  const meta = getPairMeta(symbol);
  const stepSec = TF_SECONDS[tf];
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = nowSec - count * stepSec;

  let seed = symbol.split("").reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 42);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let price = meta.baseFallback;
  const volScale = price * 0.0028;
  const out: Candle[] = [];

  for (let i = 0; i < count; i++) {
    const t = startSec + i * stepSec;
    const drift = (rand() - 0.495) * volScale;
    const open = price;
    const close = Math.max(0.001, open + drift);
    const wickUp = rand() * volScale * 0.7;
    const wickDown = rand() * volScale * 0.7;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.0005, Math.min(open, close) - wickDown);
    const volume = Math.round(150 + rand() * 1800);

    out.push({
      time: t,
      open: Number(open.toFixed(price < 10 ? 4 : 2)),
      high: Number(high.toFixed(price < 10 ? 4 : 2)),
      low: Number(low.toFixed(price < 10 ? 4 : 2)),
      close: Number(close.toFixed(price < 10 ? 4 : 2)),
      volume,
    });
    price = close;
  }
  return out;
}

export async function fetchHistoricalCandles(
  symbol: string,
  tf: TimeframeKey,
  limit = 2000
): Promise<Candle[]> {
  const clampedLimit = Math.max(100, Math.min(2000, limit));
  try {
    const all: Candle[] = [];
    let endTime: number | undefined;

    while (all.length < clampedLimit) {
      const batchSize = Math.min(1000, clampedLimit - all.length);
      const url = new URL("https://api.binance.com/api/v3/klines");
      url.searchParams.set("symbol", symbol);
      url.searchParams.set("interval", tf);
      url.searchParams.set("limit", String(batchSize));
      if (endTime) url.searchParams.set("endTime", String(endTime));

      const res = await fetch(url.toString(), { cache: "no-store" });
      if (!res.ok) throw new Error("Feed error");
      const rows = (await res.json()) as Array<[number, string, string, string, string, string]>;
      if (!Array.isArray(rows) || rows.length === 0) break;

      const parsed: Candle[] = rows.map((r) => ({
        time: Math.floor(Number(r[0]) / 1000),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      }));

      all.unshift(...parsed);
      const oldestOpenMs = Number(rows[0][0]);
      endTime = oldestOpenMs - 1;
      if (rows.length < batchSize) break;
    }

    const dedupedMap = new Map<number, Candle>();
    for (const c of all) dedupedMap.set(c.time, c);
    const sorted = Array.from(dedupedMap.values()).sort((a, b) => a.time - b.time);
    return sorted.slice(-clampedLimit).length > 0
      ? sorted.slice(-clampedLimit)
      : generateFallbackCandles(symbol, tf, clampedLimit);
  } catch {
    return generateFallbackCandles(symbol, tf, clampedLimit);
  }
}

export async function fetchLatestPrice(symbol: string, fallback: number): Promise<number> {
  try {
    const res = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${symbol}`, {
      cache: "no-store",
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { price?: string };
    const p = Number(data?.price);
    return Number.isFinite(p) && p > 0 ? p : fallback;
  } catch {
    return fallback;
  }
}

export function calcFloatingPnl(
  side: "BUY" | "SELL",
  lotSize: number,
  entryPrice: number,
  currentPrice: number,
  contractSize: number
): number {
  const diff = side === "BUY" ? currentPrice - entryPrice : entryPrice - currentPrice;
  return Number((diff * lotSize * contractSize).toFixed(2));
}

export function calcSwapAmount(
  lotSize: number,
  price: number,
  contractSize: number,
  dailySwapRate: number,
  daysHeld = 1
): number {
  const notional = lotSize * contractSize * price;
  return Number((notional * dailySwapRate * Math.max(0.25, daysHeld)).toFixed(2));
}
