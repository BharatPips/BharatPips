export interface BattleRulesConfig {
  dailyDrawdownEnabled?: boolean;
  dailyDrawdownPct?: number;
  maxDrawdownEnabled?: boolean;
  maxDrawdownPct?: number;
  noHedging?: boolean;
  maxLotSizeEnabled?: boolean;
  maxLotSize?: number;
  maxOpenTradesEnabled?: boolean;
  maxOpenTrades?: number;
  requireSl?: boolean;
  slGraceSec?: number;
}

export interface OpenTradeSnapshot {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  lotSize: number;
  hasStopLoss: boolean;
  openedAtMs: number;
  floatingPnlInr: number;
}

export interface BreachEvaluationInput {
  participantId: string;
  alreadyBreached: boolean;
  startingCapitalInr: number;
  balanceInr: number;
  equityInr: number;
  rolling24hLossInr: number;
  currentRound: number;
  nowMs: number;
  rules: BattleRulesConfig;
  openTrades: OpenTradeSnapshot[];
  incomingLotSize?: number;
}

export interface BreachDecision {
  shouldBreach: boolean;
  idempotentSkip: boolean;
  reason: string | null;
  breachedAtIso: string | null;
  eliminatedRound: number | null;
  tradeIdsToClose: string[];
  frozenBalanceInr: number;
  frozenEquityInr: number;
  idempotencyKey: string | null;
}

export function detectHedging(trades: OpenTradeSnapshot[]): boolean {
  const sidesBySymbol = new Map<string, Set<'BUY' | 'SELL'>>();
  for (const t of trades) {
    const set = sidesBySymbol.get(t.symbol) ?? new Set<'BUY' | 'SELL'>();
    set.add(t.side);
    sidesBySymbol.set(t.symbol, set);
  }
  for (const sides of sidesBySymbol.values()) {
    if (sides.has('BUY') && sides.has('SELL')) return true;
  }
  return false;
}

export function evaluateBreach(input: BreachEvaluationInput): BreachDecision {
  const tradeIds = input.openTrades.map((t) => t.id);

  if (input.alreadyBreached) {
    return {
      shouldBreach: false,
      idempotentSkip: true,
      reason: null,
      breachedAtIso: null,
      eliminatedRound: null,
      tradeIdsToClose: [],
      frozenBalanceInr: input.balanceInr,
      frozenEquityInr: input.balanceInr,
      idempotencyKey: null,
    };
  }

  const rules = input.rules ?? {};
  const cap = Math.max(1, Number(input.startingCapitalInr || 100000));
  let reason: string | null = null;

  // 1. Rolling 24h Daily Drawdown %
  if (rules.dailyDrawdownEnabled !== false && typeof rules.dailyDrawdownPct === 'number') {
    const dailyDdPct = (Math.max(0, input.rolling24hLossInr) / cap) * 100;
    if (dailyDdPct >= rules.dailyDrawdownPct) {
      reason = `DAILY_DD (${dailyDdPct.toFixed(2)}% >= ${rules.dailyDrawdownPct}%)`;
    }
  }

  // 2. Max Drawdown % (vs starting capital)
  if (!reason && rules.maxDrawdownEnabled !== false && typeof rules.maxDrawdownPct === 'number') {
    const totalLossInr = Math.max(0, cap - input.equityInr);
    const maxDdPct = (totalLossInr / cap) * 100;
    if (maxDdPct >= rules.maxDrawdownPct) {
      reason = `MAX_DD (${maxDdPct.toFixed(2)}% >= ${rules.maxDrawdownPct}%)`;
    }
  }

  // 3. No Hedging (same symbol BUY + SELL)
  if (!reason && rules.noHedging && detectHedging(input.openTrades)) {
    reason = 'NO_HEDGING';
  }

  // 4. Max Lot Size
  if (!reason && rules.maxLotSizeEnabled && typeof rules.maxLotSize === 'number') {
    const maxOpenLot = input.openTrades.reduce((m, t) => Math.max(m, t.lotSize), 0);
    const checkLot = Math.max(maxOpenLot, Number(input.incomingLotSize ?? 0));
    if (checkLot > rules.maxLotSize) {
      reason = `MAX_LOT (${checkLot} > ${rules.maxLotSize})`;
    }
  }

  // 5. Max Open Trades
  if (!reason && rules.maxOpenTradesEnabled && typeof rules.maxOpenTrades === 'number') {
    if (input.openTrades.length > rules.maxOpenTrades) {
      reason = `MAX_OPEN_TRADES (${input.openTrades.length} > ${rules.maxOpenTrades})`;
    }
  }

  // 6. Stop Loss Required (after grace window, default 180s)
  if (!reason && rules.requireSl) {
    const graceMs = Math.max(0, Number(rules.slGraceSec ?? 180)) * 1000;
    const overdue = input.openTrades.some(
      (t) => !t.hasStopLoss && input.nowMs - t.openedAtMs > graceMs
    );
    if (overdue) {
      reason = `MISSING_SL_GRACE (${Math.round(graceMs / 1000)}s)`;
    }
  }

  if (!reason) {
    return {
      shouldBreach: false,
      idempotentSkip: false,
      reason: null,
      breachedAtIso: null,
      eliminatedRound: null,
      tradeIdsToClose: [],
      frozenBalanceInr: input.balanceInr,
      frozenEquityInr: input.equityInr,
      idempotencyKey: null,
    };
  }

  const breachedAtIso = new Date(input.nowMs).toISOString();
  const realizedDelta = input.openTrades.reduce((sum, t) => sum + t.floatingPnlInr, 0);
  const frozenBalanceInr = Number((input.balanceInr + realizedDelta).toFixed(2));

  return {
    shouldBreach: true,
    idempotentSkip: false,
    reason,
    breachedAtIso,
    eliminatedRound: input.currentRound,
    tradeIdsToClose: tradeIds,
    frozenBalanceInr,
    frozenEquityInr: frozenBalanceInr,
    idempotencyKey: `breach:${input.participantId}:r${input.currentRound}`,
  };
}