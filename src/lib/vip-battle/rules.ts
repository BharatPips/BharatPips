export type VipRuleKey =
  | "mandatorySl"
  | "mandatoryTp"
  | "noHedging"
  | "noMartingale"
  | "noCopySignal"
  | "noEaAlgo"
  | "maxDailyTrades"
  | "maxTotalTrades"
  | "maxRiskPerTradePct"
  | "maxDailyLossUsd"
  | "maxFloatingLossPct"
  | "maxLotSize"
  | "maxTradeHoldMin"
  | "minScalpingHoldSec"
  | "newsBufferWindowMin"
  | "dailyProfitCapPct"
  | "inactivityLimitDays"
  | "minDaysBeforePayout";

export interface VipRuleItem {
  enabled: boolean;
  value: number;
}

export type VipRulesMap = Record<VipRuleKey, VipRuleItem>;

export interface VipRuleMeta {
  key: VipRuleKey;
  label: string;
  desc: string;
  category: "EXECUTION" | "RISK" | "TIME_LIMITS";
  hasValue: boolean;
  unit: string;
  defaultValue: number;
  step?: number;
  min?: number;
}

export const VIP_RULE_METAS: VipRuleMeta[] = [
  { key: "mandatorySl", label: "Mandatory Stop Loss", desc: "SL required on every trade", category: "EXECUTION", hasValue: false, unit: "SL", defaultValue: 1 },
  { key: "mandatoryTp", label: "Mandatory Take Profit", desc: "TP required on every trade", category: "EXECUTION", hasValue: false, unit: "TP", defaultValue: 1 },
  { key: "noHedging", label: "No Hedging", desc: "No opposite trades on same pair", category: "EXECUTION", hasValue: false, unit: "Lock", defaultValue: 1 },
  { key: "noMartingale", label: "No Martingale / Grid", desc: "Block averaging down grid", category: "EXECUTION", hasValue: false, unit: "Cap", defaultValue: 1 },
  { key: "noCopySignal", label: "No Copy / Signal Mirror", desc: "Flag mirrored order timing", category: "EXECUTION", hasValue: false, unit: "Flag", defaultValue: 1 },
  { key: "noEaAlgo", label: "No EA / Algo Bots", desc: "Manual discretionary trading only", category: "EXECUTION", hasValue: false, unit: "Bot", defaultValue: 1 },

  { key: "maxRiskPerTradePct", label: "Max Risk Per Trade", desc: "SL risk cap per position", category: "RISK", hasValue: true, unit: "%", defaultValue: 2, step: 0.5, min: 0.1 },
  { key: "maxDailyLossUsd", label: "Max Daily Loss", desc: "Hard daily loss limit", category: "RISK", hasValue: true, unit: "$", defaultValue: 250, step: 10, min: 1 },
  { key: "maxFloatingLossPct", label: "Max Floating Loss", desc: "Open equity drawdown cap", category: "RISK", hasValue: true, unit: "%", defaultValue: 5, step: 0.5, min: 0.5 },
  { key: "maxLotSize", label: "Max Lot Size", desc: "Single order max volume", category: "RISK", hasValue: true, unit: "Lot", defaultValue: 5, step: 0.1, min: 0.01 },
  { key: "dailyProfitCapPct", label: "Daily Profit Cap", desc: "Consistency profit ceiling", category: "RISK", hasValue: true, unit: "%", defaultValue: 15, step: 1, min: 1 },

  { key: "maxDailyTrades", label: "Max Daily Trades", desc: "Orders allowed per day", category: "TIME_LIMITS", hasValue: true, unit: "/day", defaultValue: 20, step: 1, min: 1 },
  { key: "maxTotalTrades", label: "Max Total Trades", desc: "Total battle trade cap", category: "TIME_LIMITS", hasValue: true, unit: "Trades", defaultValue: 200, step: 1, min: 1 },
  { key: "maxTradeHoldMin", label: "Max Trade Hold", desc: "Auto-flag overdue trades", category: "TIME_LIMITS", hasValue: true, unit: "Min", defaultValue: 1440, step: 5, min: 1 },
  { key: "minScalpingHoldSec", label: "Min Scalping Hold", desc: "Minimum hold duration", category: "TIME_LIMITS", hasValue: true, unit: "Sec", defaultValue: 30, step: 5, min: 1 },
  { key: "newsBufferWindowMin", label: "News Buffer Window", desc: "High-impact news lock", category: "TIME_LIMITS", hasValue: true, unit: "Min", defaultValue: 5, step: 1, min: 1 },
  { key: "inactivityLimitDays", label: "Inactivity Limit", desc: "Max idle days allowed", category: "TIME_LIMITS", hasValue: true, unit: "Days", defaultValue: 7, step: 1, min: 1 },
  { key: "minDaysBeforePayout", label: "Min Days Before Payout", desc: "Minimum active trading days", category: "TIME_LIMITS", hasValue: true, unit: "Days", defaultValue: 5, step: 1, min: 1 },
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