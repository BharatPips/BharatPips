export type BattleStatus = 'LOBBY' | 'LIVE' | 'PAUSED' | 'LOCKING' | 'ROUND_FREEZE' | 'ENDED';
export type BattleVisibility = 'APP' | 'BOTH' | 'ADMIN';
export type ParticipantRole = 'ADMIN' | 'TRADER' | 'SPECTATOR';
export type OrderType = 'MARKET' | 'LIMIT' | 'STOP';
export type TradeSide = 'BUY' | 'SELL';

export const ROOT_ADMIN_EMAIL = 'bharatpipsofficial@gmail.com';
export const ROOT_ADMIN_ID = 'BP001';

export const LEVERAGE_PRESETS = [1, 10, 50, 100, 200, 500, 1000, 2000] as const;
export const MIN_LEVERAGE = 1;
export const MAX_LEVERAGE = 2000;

export const SL_GRACE_SECONDS = 180;
export const MAX_SL_STRIKES = 3;
export const SETTLEMENT_LOCK_SECONDS = 10;

export function isRootAdmin(email?: string | null, userId?: string | null): boolean {
  const e = String(email ?? '').trim().toLowerCase();
  const u = String(userId ?? '').trim().toUpperCase();
  return e === ROOT_ADMIN_EMAIL || u === ROOT_ADMIN_ID;
}

export function clampLeverage(value: unknown, fallback = 100): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_LEVERAGE, Math.max(MIN_LEVERAGE, Math.round(n)));
}

export interface BattleRecord {
  id: string;
  title: string;
  status: BattleStatus;
  visibility: BattleVisibility | string;
  tier: string;
  mode: string;
  leverage: number;
  starting_capital: number;
  starting_capital_inr: number;
  duration_minutes: number;
  duration_seconds: number;
  remaining_seconds: number;
  paused_remaining_sec?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  lock_ends_at?: string | null;
  ended_at?: string | null;
  settled_at?: string | null;
  trader_pass: string;
  spectator_pass: string;
  allowed_symbols: string[];
}

export interface BattleChatMessage {
  id: string;
  battle_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: ParticipantRole;
  message: string;
  created_at: string;
}

export interface BattleResultSummary {
  battle_id: string;
  battle_title: string;
  final_rank: number | null;
  final_equity_inr: number;
  final_pnl_inr: number;
  sl_strikes: number;
  breached: boolean;
  breach_reason?: string | null;
  settled_at: string;
}
