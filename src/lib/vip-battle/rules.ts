export type VipRuleKey =
  | "mandatorySl"
  | "mandatoryTp"
  | "noHedging"
  | "noMartingale"
  | "noCopySignal"
  | "noEaAlgo"
  | "maxRiskPerTradePct"
  | "maxDailyLossUsd"
  | "maxFloatingLossPct"
  | "maxLotSize"
  | "dailyProfitCapPct"
  | "maxDailyTrades"
  | "maxTotalTrades"
  | "maxTradeHoldMin"
  | "minScalpingHoldSec"
  | "newsBufferWindowMin"
  | "inactivityLimitDays"
  | "minDaysBeforePayout"
  | "maxOpenPositions"
  | "maxTotalLot"
  | "minTradeDurationSec"
  | "maxConsecutiveLosses"
  | "maxDrawdownFromPeakPct";

export interface VipRuleItem {
  enabled: boolean;
  value: number;
}

export type VipRulesMap = Record<VipRuleKey, VipRuleItem>;
export type VipRuleCategory = "EXECUTION" | "RISK" | "TIME_LIMITS" | "WAR";

export interface VipRuleMeta {
  key: VipRuleKey;
  label: string;
  desc: string;
  category: VipRuleCategory;
  hasValue: boolean;
  unit: string;
  defaultValue: number;
  step?: number;
  min?: number;
}

export const VIP_RULE_METAS: VipRuleMeta[] = [
  // EXECUTION
  { key: "mandatorySl", label: "Mandatory Stop Loss", desc: "SL bina order reject/breach", category: "EXECUTION", hasValue: false, unit: "SL", defaultValue: 1 },
  { key: "mandatoryTp", label: "Mandatory Take Profit", desc: "TP bina order reject/breach", category: "EXECUTION", hasValue: false, unit: "TP", defaultValue: 1 },
  { key: "noHedging", label: "No Hedging", desc: "Same pair opposite trade = breach", category: "EXECUTION", hasValue: false, unit: "Lock", defaultValue: 1 },
  { key: "noMartingale", label: "No Martingale/Grid", desc: "Loss me lot double/averaging = breach", category: "EXECUTION", hasValue: false, unit: "Cap", defaultValue: 1 },
  { key: "noCopySignal", label: "No Copy/Signal", desc: "Mirror/duplicate timing = breach", category: "EXECUTION", hasValue: false, unit: "Flag", defaultValue: 1 },
  { key: "noEaAlgo", label: "No EA/Algo Bot", desc: "Spam/rapid orders = breach", category: "EXECUTION", hasValue: false, unit: "Bot", defaultValue: 1 },

  // RISK
  { key: "maxRiskPerTradePct", label: "Max Risk/Trade (%)", desc: "SL risk equity ka max %", category: "RISK", hasValue: true, unit: "%", defaultValue: 2, step: 0.5, min: 0.1 },
  { key: "maxDailyLossUsd", label: "Max Daily Loss (USD)", desc: "Din ka hard loss limit ($)", category: "RISK", hasValue: true, unit: "$", defaultValue: 250, step: 10, min: 1 },
  { key: "maxFloatingLossPct", label: "Max Floating Loss (%)", desc: "Open equity drawdown cap", category: "RISK", hasValue: true, unit: "%", defaultValue: 5, step: 0.5, min: 0.5 },
  { key: "maxLotSize", label: "Max Lot Size", desc: "Single order max lot", category: "RISK", hasValue: true, unit: "Lot", defaultValue: 5, step: 0.1, min: 0.01 },
  { key: "dailyProfitCapPct", label: "Daily Profit Cap (%)", desc: "Daily profit ceiling", category: "RISK", hasValue: true, unit: "%", defaultValue: 15, step: 1, min: 1 },

  // TIME_LIMITS
  { key: "maxDailyTrades", label: "Max Daily Trades", desc: "Ek din me max orders", category: "TIME_LIMITS", hasValue: true, unit: "/day", defaultValue: 20, step: 1, min: 1 },
  { key: "maxTotalTrades", label: "Max Total Trades", desc: "Battle total trade cap", category: "TIME_LIMITS", hasValue: true, unit: "Trades", defaultValue: 200, step: 1, min: 1 },
  { key: "maxTradeHoldMin", label: "Max Trade Hold (Min)", desc: "Overdue trade = breach", category: "TIME_LIMITS", hasValue: true, unit: "Min", defaultValue: 1440, step: 5, min: 1 },
  { key: "minScalpingHoldSec", label: "Min Scalping Hold (Sec)", desc: "Min hold before close", category: "TIME_LIMITS", hasValue: true, unit: "Sec", defaultValue: 30, step: 5, min: 1 },
  { key: "newsBufferWindowMin", label: "News Buffer (Min)", desc: "High-impact news lock", category: "TIME_LIMITS", hasValue: true, unit: "Min", defaultValue: 5, step: 1, min: 1 },
  { key: "inactivityLimitDays", label: "Inactivity Limit (Days)", desc: "Max idle days allowed", category: "TIME_LIMITS", hasValue: true, unit: "Days", defaultValue: 7, step: 1, min: 1 },
  { key: "minDaysBeforePayout", label: "Min Days Before Payout", desc: "Min active trading days", category: "TIME_LIMITS", hasValue: true, unit: "Days", defaultValue: 5, step: 1, min: 1 },

  // WAR
  { key: "maxOpenPositions", label: "Max Open Positions", desc: "Ek time pe max open trades", category: "WAR", hasValue: true, unit: "Pos", defaultValue: 5, step: 1, min: 1 },
  { key: "maxTotalLot", label: "Max Total Lot", desc: "Total lot sum cap", category: "WAR", hasValue: true, unit: "Lot", defaultValue: 20, step: 1, min: 0.1 },
  { key: "minTradeDurationSec", label: "Min Trade Duration (Sec)", desc: "Min hold before close", category: "WAR", hasValue: true, unit: "Sec", defaultValue: 60, step: 10, min: 1 },
  { key: "maxConsecutiveLosses", label: "Max Consecutive Losses", desc: "Lagatar losses cap", category: "WAR", hasValue: true, unit: "Loss", defaultValue: 3, step: 1, min: 1 },
  { key: "maxDrawdownFromPeakPct", label: "Max Drawdown Peak (%)", desc: "Peak equity se drawdown", category: "WAR", hasValue: true, unit: "%", defaultValue: 10, step: 1, min: 1 },
];

export function createDefaultVipRules(): VipRulesMap {
  const map = {} as VipRulesMap;
  for (const meta of VIP_RULE_METAS) {
    map[meta.key] = { enabled: false, value: meta.defaultValue };
  }
  return map;
}

export function countActiveVipRules(rules?: Partial<VipRulesMap> | null): number {
  if (!rules) return 0;
  return VIP_RULE_METAS.reduce((acc, m) => acc + (rules[m.key]?.enabled ? 1 : 0), 0);
}

export function getRuleMeta(key: VipRuleKey): VipRuleMeta | undefined {
  return VIP_RULE_METAS.find((m) => m.key === key);
}

export function isRuleEnabled(rules: Partial<VipRulesMap> | null | undefined, key: VipRuleKey): boolean {
  return Boolean(rules?.[key]?.enabled);
}

export function getRuleValue(rules: Partial<VipRulesMap> | null | undefined, key: VipRuleKey): number {
  const v = rules?.[key]?.value;
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}
