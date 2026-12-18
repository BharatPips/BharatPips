export type RuleKey =
  | "dailyDrawdown"
  | "maxTotalDrawdown"
  | "profitTarget"
  | "trailingDrawdown"
  | "minTradingDays"
  | "challengeDurationDays"
  | "maxLeverage"
  | "maxPositionSizeUsd"
  | "maxOpenTrades"
  | "consistencyMaxDaySharePct"
  | "minTradeHoldSec"
  | "profitSplitPct"
  | "noNewsTrading"
  | "noWeekendHolding"
  | "requireStopLoss"
  | "noHedging"
  | "noMartingale"
  | "maxDailyTrades"
  | "maxRiskPerTradePct"
  | "maxInactiveDays";

export interface RuleConfig {
  enabled: boolean;
  pct?: number;
  amount?: number;
  value?: number;
  windowMinutes?: number;
}

export type CompetitionRulesMap = Partial<Record<RuleKey, RuleConfig>>;

export interface CompetitionAccountState {
  status: "ACTIVE" | "PASSED" | "BREACHED" | "EXPIRED";
  breachReason?: string;
  breachedAt?: string;
  startingBalance: number;
  equity: number;
  dayStartEquity: number;
  peakEquity: number;
  openTradesCount: number;
  dailyTradesCount: number;
  activeTradingDays: number;
  lastTradeAt?: string;
  dailyProfitByDate: Record<string, number>;
}

export function getActiveRuleLabels(rules: CompetitionRulesMap = {}): string[] {
  const labels: string[] = [];
  if (rules.dailyDrawdown?.enabled) labels.push(`Daily DD ${rules.dailyDrawdown.pct ?? 5}%`);
  if (rules.maxTotalDrawdown?.enabled) labels.push(`Max DD ${rules.maxTotalDrawdown.pct ?? 10}%`);
  if (rules.profitTarget?.enabled) labels.push(`Target ${rules.profitTarget.pct ?? 10}%`);
  if (rules.trailingDrawdown?.enabled) labels.push(`Trailing DD ${rules.trailingDrawdown.pct ?? 6}%`);
  if (rules.minTradingDays?.enabled) labels.push(`Min ${rules.minTradingDays.value ?? 3}d`);
  if (rules.challengeDurationDays?.enabled) labels.push(`${rules.challengeDurationDays.value ?? 30}d Duration`);
  if (rules.maxLeverage?.enabled) labels.push(`Max 1:${rules.maxLeverage.value ?? 25}`);
  if (rules.maxPositionSizeUsd?.enabled) labels.push(`Max $${rules.maxPositionSizeUsd.amount ?? 25000}`);
  if (rules.maxOpenTrades?.enabled) labels.push(`Max ${rules.maxOpenTrades.value ?? 5} Trades`);
  if (rules.consistencyMaxDaySharePct?.enabled) labels.push(`Consistency ${rules.consistencyMaxDaySharePct.pct ?? 40}%`);
  if (rules.minTradeHoldSec?.enabled) labels.push(`Hold >=${rules.minTradeHoldSec.value ?? 30}s`);
  if (rules.profitSplitPct?.enabled) labels.push(`Split ${rules.profitSplitPct.pct ?? 80}%`);
  if (rules.noNewsTrading?.enabled) labels.push("No News");
  if (rules.noWeekendHolding?.enabled) labels.push("No Weekend");
  if (rules.requireStopLoss?.enabled) labels.push("SL Required");
  if (rules.noHedging?.enabled) labels.push("No Hedging");
  if (rules.noMartingale?.enabled) labels.push("No Martingale");
  if (rules.maxDailyTrades?.enabled) labels.push(`Max ${rules.maxDailyTrades.value ?? 20}/day`);
  if (rules.maxRiskPerTradePct?.enabled) labels.push(`Risk <=${rules.maxRiskPerTradePct.pct ?? 2}%`);
  if (rules.maxInactiveDays?.enabled) labels.push(`Inactive <=${rules.maxInactiveDays.value ?? 7}d`);
  return labels;
}
