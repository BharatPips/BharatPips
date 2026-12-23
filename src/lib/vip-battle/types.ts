export type BattleStatus = 'LOBBY' | 'LIVE' | 'PAUSED' | 'LOCKING' | 'ROUND_FREEZE' | 'ENDED';
export type BattleVisibility = 'APP' | 'BOTH' | 'ADMIN';

export const ROOT_ADMIN_EMAIL = 'bharatpipsofficial@gmail.com';
export const ROOT_ADMIN_ID = 'BP001';
export const SL_GRACE_SECONDS = 180;
export const MAX_SL_STRIKES = 3;
export const SETTLEMENT_LOCK_SECONDS = 10;

export interface BattleRecord {
  id: string;
  title: string;
  status: BattleStatus;
  visibility?: BattleVisibility | string | null;
  tier?: string | null;
  mode?: string | null;
  leverage?: number | null;
  starting_capital?: number | null;
  starting_capital_inr?: number | null;
  duration_minutes?: number | null;
  duration_seconds?: number | null;
  duration_sec?: number | null;
  remaining_seconds?: number | null;
  paused_remaining_sec?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  lock_ends_at?: string | null;
  ended_at?: string | null;
  settled_at?: string | null;
  trader_pass?: string | null;
  spectator_pass?: string | null;
}

export interface BattleAuditEvent {
  id: string;
  battle_id?: string;
  event_type: string;
  actor?: string | null;
  message: string;
  created_at: string;
}

export function isRootAdmin(email?: string | null, userId?: string | null): boolean {
  const e = String(email ?? '').trim().toLowerCase();
  const u = String(userId ?? '').trim().toUpperCase();
  return e === ROOT_ADMIN_EMAIL || u === ROOT_ADMIN_ID;
}

export type AdminBattleAction = 'LIVE' | 'PAUSED' | 'RESUME' | 'EXTEND_5M' | 'EXTEND_15M' | 'LOCKING' | 'ENDED' | 'ROTATE_PASS';

export function normalizeActionStatus(action: string): BattleStatus | null {
  const a = String(action || '').trim().toUpperCase();
  if (a === 'LIVE' || a === 'START_LIVE') return 'LIVE';
  if (a === 'PAUSED' || a === 'PAUSE') return 'PAUSED';
  if (a === 'RESUME') return 'LIVE';
  if (a === 'LOCKING' || a === 'LOCK_10S') return 'LOCKING';
  if (a === 'ENDED' || a === 'END' || a === 'SETTLE') return 'ENDED';
  return null;
}
