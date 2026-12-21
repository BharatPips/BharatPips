export type BattleStatus = "DRAFT" | "LOBBY" | "LIVE" | "ENDED" | "CLOSED";
export type ParticipantRole = "TRADER" | "SPECTATOR";
export type ParticipantStatus = "ACTIVE" | "BREACHED" | "DISQUALIFIED";

export interface BattleTrade {
  id: string;
  participantId: string;
  userId: string;
  symbol: string;
  side: "BUY" | "SELL";
  lots: number;
  entryPrice: number;
  markPrice: number;
  slPrice?: number | null;
  tpPrice?: number | null;
  status: "OPEN" | "CLOSED";
  closeReason?: "MANUAL" | "SL_HIT" | "TP_HIT" | "BREACH" | "SETTLED";
  openedAt: string;
  closedAt?: string | null;
  realizedPnlInr?: number;
}

export interface BattleParticipant {
  id: string;
  userId: string;
  code: string;
  name: string;
  role: ParticipantRole;
  status: ParticipantStatus;
  breachedAt?: string | null;
  balanceInr: number;
  startingCapitalInr: number;
  leverage: number;
  usedMarginInr: number;
  floatingPnlInr: number;
  equityInr: number;
  wins: number;
  losses: number;
  openCount: number;
  closedCount: number;
  avgCloseSec: number;
  bestTradeInr: number;
  worstTradeInr: number;
}

export function computeTradeFloatingPnl(
  trade: Pick<BattleTrade, "side" | "lots" | "entryPrice" | "markPrice">,
  contractSize = 1
): number {
  const diff =
    trade.side === "BUY"
      ? trade.markPrice - trade.entryPrice
      : trade.entryPrice - trade.markPrice;
  return Number((diff * trade.lots * contractSize).toFixed(2));
}

export function computeRequiredMargin(notionalInr: number, leverage: number): number {
  const safeLev = Math.max(1, Number(leverage) || 1);
  return Number((Math.max(0, notionalInr) / safeLev).toFixed(2));
}

export function computeAccountTelemetry(
  startingCapitalInr: number,
  closedRealizedPnlInr: number,
  openTrades: BattleTrade[],
  leverage: number
) {
  const balanceInr = Number((startingCapitalInr + closedRealizedPnlInr).toFixed(2));
  const floatingPnlInr = Number(
    openTrades.reduce((sum, t) => sum + computeTradeFloatingPnl(t), 0).toFixed(2)
  );
  const equityInr = Number((balanceInr + floatingPnlInr).toFixed(2));
  const usedMarginInr = Number(
    openTrades
      .reduce((sum, t) => sum + computeRequiredMargin(t.entryPrice * t.lots, leverage), 0)
      .toFixed(2)
  );
  const overallPnlInr = Number((equityInr - startingCapitalInr).toFixed(2));
  const returnPct =
    startingCapitalInr > 0
      ? Number(((overallPnlInr / startingCapitalInr) * 100).toFixed(2))
      : 0;

  return {
    balanceInr,
    floatingPnlInr,
    equityInr,
    usedMarginInr,
    freeMarginInr: Number((equityInr - usedMarginInr).toFixed(2)),
    overallPnlInr,
    returnPct,
  };
}

export function sortTradersBreachLast(traders: BattleParticipant[]): BattleParticipant[] {
  return [...traders].sort((a, b) => {
    const aOut = a.status === "BREACHED" || a.status === "DISQUALIFIED";
    const bOut = b.status === "BREACHED" || b.status === "DISQUALIFIED";
    if (aOut && !bOut) return 1;
    if (!aOut && bOut) return -1;
    if (aOut && bOut) {
      const aTime = a.breachedAt ? new Date(a.breachedAt).getTime() : 0;
      const bTime = b.breachedAt ? new Date(b.breachedAt).getTime() : 0;
      if (aTime !== bTime) return aTime - bTime;
    }
    return b.equityInr - a.equityInr;
  });
}

export function shouldTriggerSlOrTp(
  trade: Pick<BattleTrade, "side" | "markPrice" | "slPrice" | "tpPrice">
): "SL_HIT" | "TP_HIT" | null {
  const { side, markPrice, slPrice, tpPrice } = trade;
  if (side === "BUY") {
    if (slPrice != null && markPrice <= slPrice) return "SL_HIT";
    if (tpPrice != null && markPrice >= tpPrice) return "TP_HIT";
  } else {
    if (slPrice != null && markPrice >= slPrice) return "SL_HIT";
    if (tpPrice != null && markPrice <= tpPrice) return "TP_HIT";
  }
  return null;
}
export interface BattleBreachRules {
  maxDailyLossPct: number;
  maxDrawdownPct: number;
  lockLeverage: boolean;
  autoDisqualify: boolean;
}

export const DEFAULT_BATTLE_BREACH_RULES: BattleBreachRules = {
  maxDailyLossPct: 5,
  maxDrawdownPct: 10,
  lockLeverage: true,
  autoDisqualify: true,
};

export function evaluateAccountBreach(
  startingCapitalInr: number,
  dayStartEquityInr: number,
  liveEquityInr: number,
  rules: BattleBreachRules = DEFAULT_BATTLE_BREACH_RULES
): { breached: boolean; reason: "DAILY_DD" | "MAX_DD" | null; floorInr: number } {
  const safeStart = Math.max(1, Number(startingCapitalInr) || 1);
  const safeDayStart = Math.max(1, Number(dayStartEquityInr) || safeStart);
  const dailyFloor = safeDayStart * (1 - Math.max(0, rules.maxDailyLossPct) / 100);
  const maxFloor = safeStart * (1 - Math.max(0, rules.maxDrawdownPct) / 100);
  const floorInr = Number(Math.max(dailyFloor, maxFloor).toFixed(2));

  if (rules.maxDrawdownPct > 0 && liveEquityInr <= maxFloor) {
    return { breached: true, reason: "MAX_DD", floorInr };
  }
  if (rules.maxDailyLossPct > 0 && liveEquityInr <= dailyFloor) {
    return { breached: true, reason: "DAILY_DD", floorInr };
  }
  return { breached: false, reason: null, floorInr };
}