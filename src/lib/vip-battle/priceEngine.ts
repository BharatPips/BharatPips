export type BattleAsset = "BTCUSD" | "ETHUSD" | "XAUUSD" | "XAGUSD";

export interface AssetSpec {
  symbol: BattleAsset;
  contractUnitsPerLot: number;
  defaultSpreadBps: number;
  defaultSlippageBps: number;
  providerMode: "CRYPTO_WS" | "FREE_SPOT" | "PAID_METALS_FEED";
}

export const ASSET_SPECS: Record<BattleAsset, AssetSpec> = {
  BTCUSD: { symbol: "BTCUSD", contractUnitsPerLot: 1, defaultSpreadBps: 4, defaultSlippageBps: 3, providerMode: "CRYPTO_WS" },
  ETHUSD: { symbol: "ETHUSD", contractUnitsPerLot: 10, defaultSpreadBps: 6, defaultSlippageBps: 4, providerMode: "CRYPTO_WS" },
  XAUUSD: { symbol: "XAUUSD", contractUnitsPerLot: 100, defaultSpreadBps: 12, defaultSlippageBps: 8, providerMode: "FREE_SPOT" },
  XAGUSD: { symbol: "XAGUSD", contractUnitsPerLot: 5000, defaultSpreadBps: 18, defaultSlippageBps: 12, providerMode: "FREE_SPOT" },
};

export interface NormalizedTick {
  symbol: BattleAsset;
  priceUsd: number;
  usdInr: number;
  sourceTsMs: number;
  provider: string;
  stale: boolean;
}

export function isTickStale(sourceTsMs: number, nowMs = Date.now(), maxAgeMs = 8000): boolean {
  return !sourceTsMs || nowMs - sourceTsMs > maxAgeMs;
}

export function getMetalsProviderConfig() {
  const apiKey = process.env.METALS_API_KEY?.trim() || "";
  const mode = apiKey ? "PAID_METALS_FEED" : "FREE_SPOT";
  return { mode, apiKey };
}

export function computeFillPrice(
  symbol: BattleAsset,
  side: "BUY" | "SELL",
  orderType: "MARKET" | "LIMIT" | "STOP",
  markUsd: number,
  limitOrStopUsd?: number
): { accepted: boolean; fillUsd?: number; reason?: string } {
  const spec = ASSET_SPECS[symbol];
  const spreadFactor = spec.defaultSpreadBps / 10000;
  const slipFactor = spec.defaultSlippageBps / 10000;

  if (orderType === "MARKET") {
    const fillUsd = side === "BUY"
      ? markUsd * (1 + spreadFactor + slipFactor)
      : markUsd * (1 - spreadFactor - slipFactor);
    return { accepted: true, fillUsd };
  }

  if (typeof limitOrStopUsd !== "number" || !Number.isFinite(limitOrStopUsd)) {
    return { accepted: false, reason: "MISSING_TRIGGER_PRICE" };
  }

  if (orderType === "LIMIT") {
    const ok = side === "BUY" ? markUsd <= limitOrStopUsd : markUsd >= limitOrStopUsd;
    return ok ? { accepted: true, fillUsd: limitOrStopUsd } : { accepted: false, reason: "LIMIT_NOT_REACHED" };
  }

  const triggered = side === "BUY" ? markUsd >= limitOrStopUsd : markUsd <= limitOrStopUsd;
  if (!triggered) return { accepted: false, reason: "STOP_NOT_TRIGGERED" };
  const fillUsd = side === "BUY"
    ? limitOrStopUsd * (1 + spreadFactor + slipFactor)
    : limitOrStopUsd * (1 - spreadFactor - slipFactor);
  return { accepted: true, fillUsd };
}