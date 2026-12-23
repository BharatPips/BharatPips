export type OrderExecutionMode = 'MARKET' | 'LIMIT';
export type TradeSide = 'BUY' | 'SELL';

export interface RiskPreviewInput {
  side: TradeSide;
  mode: OrderExecutionMode;
  marketPrice: number;
  limitPrice?: number;
  quantity: number;
  leverage: number;
  contractMultiplier?: number;
  stopLoss?: number | null;
  takeProfit?: number | null;
}

export interface RiskPreviewOutput {
  entryPrice: number;
  notionalValue: number;
  requiredMargin: number;
  estLoss: number | null;
  estProfit: number | null;
  rrRatio: string;
}

export function computeTradeRiskPreview(input: RiskPreviewInput): RiskPreviewOutput {
  const qty = Math.max(0, Number(input.quantity || 0));
  const lev = Math.max(1, Number(input.leverage || 1));
  const mult = Math.max(1, Number(input.contractMultiplier || 1));
  const entryPrice =
    input.mode === 'LIMIT' && input.limitPrice && input.limitPrice > 0
      ? Number(input.limitPrice)
      : Math.max(0, Number(input.marketPrice || 0));

  const notionalValue = entryPrice * qty * mult;
  const requiredMargin = notionalValue / lev;

  const dir = input.side === 'BUY' ? 1 : -1;

  let estLoss: number | null = null;
  if (typeof input.stopLoss === 'number' && Number.isFinite(input.stopLoss) && input.stopLoss > 0 && entryPrice > 0) {
    const rawLoss = (entryPrice - input.stopLoss) * dir * qty * mult;
    estLoss = Number(Math.max(0, rawLoss).toFixed(2));
  }

  let estProfit: number | null = null;
  if (typeof input.takeProfit === 'number' && Number.isFinite(input.takeProfit) && input.takeProfit > 0 && entryPrice > 0) {
    const rawProfit = (input.takeProfit - entryPrice) * dir * qty * mult;
    estProfit = Number(Math.max(0, rawProfit).toFixed(2));
  }

  const rrRatio =
    estLoss && estLoss > 0 && estProfit !== null
      ? `1:${(estProfit / estLoss).toFixed(2)}`
      : '?';

  return { entryPrice, notionalValue, requiredMargin, estLoss, estProfit, rrRatio };
}
