export const DEFAULT_USD_INR = 90; // Admin/env se override kar sakte hain

export interface OpenTrade {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  lotSize: number;
  entryPrice: number;
  leverage: number;
  swap?: number;
  requiredMargin: number; // Trade open karte waqt lock hua margin
}

export function computeTradeMargin(
  price: number,
  lotSize: number,
  leverage: number,
  contractSize = 1
): number {
  const safePrice = Math.max(0, Number(price) || 0);
  const safeLot = Math.max(0, Number(lotSize) || 0);
  const safeLev = Math.max(1, Number(leverage) || 1);
  return Number(((safePrice * safeLot * contractSize) / safeLev).toFixed(2));
}

export function computeTradePnlUsd(
  trade: Pick<OpenTrade, "side" | "lotSize" | "entryPrice" | "swap">,
  currentPrice: number,
  contractSize = 1
): number {
  const diff =
    trade.side === "BUY"
      ? currentPrice - trade.entryPrice
      : trade.entryPrice - currentPrice;
  const rawUsd = diff * trade.lotSize * contractSize;
  const swapUsd = Number(trade.swap || 0);
  return Number((rawUsd + swapUsd).toFixed(2));
}

export function computeAccountRisk(params: {
  balance: number;
  openTrades: OpenTrade[];
  currentPrices: Record<string, number>;
  usdInrRate?: number;
}) {
  const rate = Math.max(1, Number(params.usdInrRate || DEFAULT_USD_INR));

  const usedMargin = Number(
    params.openTrades
      .reduce((acc, t) => acc + Math.max(0, Number(t.requiredMargin || 0)), 0)
      .toFixed(2)
  );

  const floatingPnlUsd = Number(
    params.openTrades
      .reduce((acc, t) => {
        const px = Number(params.currentPrices[t.symbol] ?? t.entryPrice);
        return acc + computeTradePnlUsd(t, px);
      }, 0)
      .toFixed(2)
  );

  const floatingPnlInr = Number((floatingPnlUsd * rate).toFixed(2));
  const equity = Number((Number(params.balance || 0) + floatingPnlInr).toFixed(2));
  const freeMargin = Number((equity - usedMargin).toFixed(2));
  const marginLevelPct =
    usedMargin > 0 ? Number(((equity / usedMargin) * 100).toFixed(2)) : null;

  return {
    usedMargin,
    floatingPnlUsd,
    floatingPnlInr,
    equity,
    freeMargin,
    marginLevelPct,
    usdInrRate: rate,
  };
}

export function canOpenTrade(params: {
  freeMargin: number;
  requiredMargin: number;
}): { ok: boolean; reason?: string } {
  if (params.requiredMargin <= 0) {
    return { ok: false, reason: "Invalid lot size ya price" };
  }
  if (params.freeMargin < params.requiredMargin) {
    return {
      ok: false,
      reason: `Free Margin kam hai (Required: ₹${params.requiredMargin.toFixed(2)}, Free: ₹${params.freeMargin.toFixed(2)})`,
    };
  }
  return { ok: true };
}

export function formatInr(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}₹${Math.abs(Number(amount || 0)).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
