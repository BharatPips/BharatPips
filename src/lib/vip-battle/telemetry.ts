import { clampLeverage, TradeSide } from './types';

export interface LivePositionRow {
  id: string;
  userId: string;
  displayName?: string;
  symbol: string;
  side: TradeSide;
  orderType: 'MARKET' | 'LIMIT' | 'STOP';
  status: 'PENDING' | 'OPEN' | 'CLOSED' | 'CANCELLED';
  quantity: number;
  leverage: number;
  entryPrice: number;
  markPrice: number;
  stopLoss?: number | null;
  takeProfit?: number | null;
  exitPrice?: number | null;
  realizedPnl: number;
  openedAt: string;
  closedAt?: string | null;
  closedReason?: string | null;
  slGraceDeadline?: string | null;
  slStrikes: number;
}

export function computePositionMarginInr(pos: Pick<LivePositionRow, 'entryPrice' | 'quantity' | 'leverage'>): number {
  const lev = clampLeverage(pos.leverage, 100);
  return (Math.max(0, pos.entryPrice) * Math.max(0, pos.quantity)) / lev;
}

export function computeUnrealizedPnlInr(pos: Pick<LivePositionRow, 'side' | 'entryPrice' | 'markPrice' | 'quantity' | 'status'>): number {
  if (pos.status !== 'OPEN') return 0;
  const dir = pos.side === 'BUY' ? 1 : -1;
  return Number(((pos.markPrice - pos.entryPrice) * dir * pos.quantity).toFixed(2));
}

export function computeHoldSeconds(openedAt: string, closedAt?: string | null, nowMs = Date.now()): number {
  const start = Date.parse(openedAt);
  if (Number.isNaN(start)) return 0;
  const end = closedAt && !Number.isNaN(Date.parse(closedAt)) ? Date.parse(closedAt) : nowMs;
  return Math.max(0, Math.floor((end - start) / 1000));
}

export function formatDurationCompact(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return h + 'h ' + (m % 60) + 'm';
  }
  return m + 'm ' + r + 's';
}