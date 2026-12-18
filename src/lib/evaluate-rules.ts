import { CompetitionAccountState, CompetitionRulesMap } from "./competition-rules";

export interface TradeContext {
  symbol: string;
  side: "BUY" | "SELL";
  notionalUsd: number;
  leverage: number;
  hasStopLoss: boolean;
  riskPct?: number;
  holdSeconds?: number;
  isNearHighImpactNews?: boolean;
  isWeekend?: boolean;
  hasOppositeOpenTrade?: boolean;
  isMartingaleLot?: boolean;
  closedProfit?: number;
  dateKey: string;
}

export function evaluateCompetitionRules(
  rules: CompetitionRulesMap,
  acc: CompetitionAccountState,
  trade?: TradeContext
): { breached: boolean; reason?: string } {
  if (acc.status === "BREACHED") {
    return { breached: true, reason: acc.breachReason || "Account already breached" };
  }

  if (rules.dailyDrawdown?.enabled) {
    const maxLoss = rules.dailyDrawdown.amount ?? (acc.dayStartEquity * (rules.dailyDrawdown.pct ?? 5)) / 100;
    if (acc.dayStartEquity - acc.equity >= maxLoss) {
      return { breached: true, reason: "Daily Drawdown limit breached" };
    }
  }

  if (rules.maxTotalDrawdown?.enabled) {
    const maxLoss = rules.maxTotalDrawdown.amount ?? (acc.startingBalance * (rules.maxTotalDrawdown.pct ?? 10)) / 100;
    if (acc.startingBalance - acc.equity >= maxLoss) {
      return { breached: true, reason: "Max Total Drawdown breached" };
    }
  }

  if (rules.trailingDrawdown?.enabled) {
    const trail = rules.trailingDrawdown.amount ?? (acc.peakEquity * (rules.trailingDrawdown.pct ?? 6)) / 100;
    if (acc.peakEquity - acc.equity >= trail) {
      return { breached: true, reason: "Trailing Drawdown breached" };
    }
  }

  if (rules.consistencyMaxDaySharePct?.enabled && trade?.closedProfit && trade.closedProfit > 0) {
    const map = {
      ...acc.dailyProfitByDate,
      [trade.dateKey]: (acc.dailyProfitByDate[trade.dateKey] ?? 0) + trade.closedProfit,
    };
    const totalProfit = Object.values(map).reduce((a, b) => a + Math.max(0, b), 0);
    if (totalProfit > 0) {
      const share = ((map[trade.dateKey] ?? 0) / totalProfit) * 100;
      if (share > (rules.consistencyMaxDaySharePct.pct ?? 40)) {
        return { breached: true, reason: "Consistency rule breached" };
      }
    }
  }

  if (trade) {
    if (rules.requireStopLoss?.enabled && !trade.hasStopLoss) {
      return { breached: true, reason: "Mandatory Stop Loss rule breached" };
    }
    if (rules.noHedging?.enabled && trade.hasOppositeOpenTrade) {
      return { breached: true, reason: "No Hedging rule breached" };
    }
    if (rules.noMartingale?.enabled && trade.isMartingaleLot) {
      return { breached: true, reason: "Martingale/Grid rule breached" };
    }
    if (rules.noNewsTrading?.enabled && trade.isNearHighImpactNews) {
      return { breached: true, reason: "High-impact news trading rule breached" };
    }
    if (rules.noWeekendHolding?.enabled && trade.isWeekend) {
      return { breached: true, reason: "Weekend holding rule breached" };
    }
    if (rules.maxLeverage?.enabled && trade.leverage > (rules.maxLeverage.value ?? 25)) {
      return { breached: true, reason: "Max leverage limit breached" };
    }
    if (rules.maxPositionSizeUsd?.enabled && trade.notionalUsd > (rules.maxPositionSizeUsd.amount ?? 25000)) {
      return { breached: true, reason: "Max position size breached" };
    }
    if (rules.maxOpenTrades?.enabled && acc.openTradesCount > (rules.maxOpenTrades.value ?? 5)) {
      return { breached: true, reason: "Max open trades limit breached" };
    }
    if (rules.maxDailyTrades?.enabled && acc.dailyTradesCount > (rules.maxDailyTrades.value ?? 20)) {
      return { breached: true, reason: "Max daily trades limit breached" };
    }
    if (rules.maxRiskPerTradePct?.enabled && typeof trade.riskPct === "number" && trade.riskPct > (rules.maxRiskPerTradePct.pct ?? 2)) {
      return { breached: true, reason: "Max risk per trade breached" };
    }
    if (rules.minTradeHoldSec?.enabled && typeof trade.holdSeconds === "number" && trade.holdSeconds < (rules.minTradeHoldSec.value ?? 30)) {
      return { breached: true, reason: "Minimum trade hold time breached" };
    }
  }

  return { breached: false };
}
