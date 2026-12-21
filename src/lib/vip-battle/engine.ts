export type TradeSide = 'buy' | 'sell';

export interface BattleRules {
  max_dd_pct: number;
  max_lots?: number;
  allowed_symbols?: string[];
  swap_rate_inr_per_lot_day?: number;
}

export interface ParticipantMetricsInput {
  starting_capital_inr: number;
  cash_balance_inr: number;
  realized_pnl_inr: number;
  floating_pnl_inr: number;
  margin_used_inr: number;
  peak_capital_inr: number;
  floor_capital_inr: number;
  is_late_join: boolean;
}

export function calculateFloatingPnlInr(params: {
  side: TradeSide;
  entryPrice: number;
  currentPrice: number;
  lots: number;
  contractSize: number;
  inrPerQuoteUnit: number;
  swapChargedInr: number;
}): number {
  const { side, entryPrice, currentPrice, lots, contractSize, inrPerQuoteUnit, swapChargedInr } = params;
  const diff = side === 'buy' ? currentPrice - entryPrice : entryPrice - currentPrice;
  const grossInr = diff * lots * contractSize * inrPerQuoteUnit;
  return Number((grossInr - swapChargedInr).toFixed(2));
}

export function calculateMarginRequiredInr(params: {
  lots: number;
  contractSize: number;
  price: number;
  leverage: number;
  inrPerQuoteUnit: number;
}): number {
  const safeLeverage = Math.max(1, params.leverage);
  const notionalInr = params.lots * params.contractSize * params.price * params.inrPerQuoteUnit;
  return Number((notionalInr / safeLeverage).toFixed(2));
}

export function calculateSwapInr(params: {
  lots: number;
  swapEnabled: boolean;
  elapsedSeconds: number;
  dailyRateInrPerLot: number;
}): number {
  if (!params.swapEnabled || params.elapsedSeconds <= 0) return 0;
  const daysFraction = params.elapsedSeconds / 86400;
  return Number((params.lots * params.dailyRateInrPerLot * daysFraction).toFixed(2));
}

export function evaluateParticipantState(input: ParticipantMetricsInput, rules: BattleRules) {
  const liveCapitalInr = Number((input.cash_balance_inr + input.floating_pnl_inr).toFixed(2));
  const freeMarginInr = Number((liveCapitalInr - input.margin_used_inr).toFixed(2));
  const overallPnlInr = Number((liveCapitalInr - input.starting_capital_inr).toFixed(2));
  const growthPct =
    input.starting_capital_inr > 0
      ? Number(((overallPnlInr / input.starting_capital_inr) * 100).toFixed(2))
      : 0;

  const peakCapitalInr = Math.max(input.peak_capital_inr, liveCapitalInr);
  const floorCapitalInr = Math.min(input.floor_capital_inr, liveCapitalInr);

  const ddLimitInr = (input.starting_capital_inr * (rules.max_dd_pct || 3)) / 100;
  const currentDrawdownInr = Math.max(0, Number((input.starting_capital_inr - liveCapitalInr).toFixed(2)));
  const breachBufferPct =
    ddLimitInr > 0 ? Number(Math.min(100, (currentDrawdownInr / ddLimitInr) * 100).toFixed(2)) : 0;

  const shouldBreach =
    liveCapitalInr <= 0 ||
    freeMarginInr < 0 ||
    (ddLimitInr > 0 && currentDrawdownInr >= ddLimitInr);

  return {
    liveCapitalInr,
    freeMarginInr,
    overallPnlInr,
    growthPct,
    peakCapitalInr,
    floorCapitalInr,
    currentDrawdownInr,
    breachBufferPct,
    shouldBreach,
  };
}

export function compareLeaderboardRows<
  T extends { is_breached: boolean; live_capital_inr: number; growth_pct: number; joined_at: string }
>(a: T, b: T): number {
  if (a.is_breached !== b.is_breached) return a.is_breached ? 1 : -1;
  if (b.live_capital_inr !== a.live_capital_inr) return b.live_capital_inr - a.live_capital_inr;
  if (b.growth_pct !== a.growth_pct) return b.growth_pct - a.growth_pct;
  return a.joined_at.localeCompare(b.joined_at);
}