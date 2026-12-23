import { clampLeverage, OrderType, TradeSide } from './types';

export interface BrokerPreviewInput {
  side: TradeSide;
  orderType: OrderType;
  marketPrice: number;
  targetPrice?: number | null;
  quantity: number;
  battleLeverage: number;
  contractMultiplier?: number;
  stopLoss?: number | null;
  takeProfit?: number | null;
  availableBalanceInr?: number;
}

export interface BrokerPreviewOutput {
  effectiveLeverage: number;
  entryPrice: number;
  notionalInr: number;
  requiredMarginInr: number;
  marginOk: boolean;
  estLossInr: number | null;
  estProfitInr: number | null;
  rrLabel: string;
}

export function computeBrokerPreview(input: BrokerPreviewInput): BrokerPreviewOutput {
  const effectiveLeverage = clampLeverage(input.battleLeverage, 100);
  const qty = Math.max(0, Number(input.quantity || 0));
  const mult = Math.max(1, Number(input.contractMultiplier || 1));
  const entryPrice =
    input.orderType !== 'MARKET' && input.targetPrice && input.targetPrice > 0
      ? Number(input.targetPrice)
      : Math.max(0, Number(input.marketPrice || 0));

  const notionalInr = entryPrice * qty * mult;
  const requiredMarginInr = notionalInr / effectiveLeverage;
  const avail = typeof input.availableBalanceInr === 'number' ? input.availableBalanceInr : Infinity;
  const marginOk = requiredMarginInr <= avail;

  const dir = input.side === 'BUY' ? 1 : -1;
  const estLossInr =
    input.stopLoss && input.stopLoss > 0 && entryPrice > 0
      ? Number(Math.max(0, (entryPrice - input.stopLoss) * dir * qty * mult).toFixed(2))
      : null;

  const estProfitInr =
    input.takeProfit && input.takeProfit > 0 && entryPrice > 0
      ? Number(Math.max(0, (input.takeProfit - entryPrice) * dir * qty * mult).toFixed(2))
      : null;

  const rrLabel =
    estLossInr && estLossInr > 0 && estProfitInr !== null
      ? `1:${(estProfitInr / estLossInr).toFixed(2)}`
      : '?';

  return { effectiveLeverage, entryPrice, notionalInr, requiredMarginInr, marginOk, estLossInr, estProfitInr, rrLabel };
}
