// VIP Battle — shared types

export type VipBattleStatus = "LOBBY" | "LIVE" | "PAUSED" | "LOCKING" | "SETTLING" | "ENDED" | "ARCHIVED" | "CANCELLED";
export type VipBattleTier = "BEGINNER" | "PRO" | "ELITE";
export type VipBattleMode = "SIMPLE" | "PRO_DD";
export type VipBattleVisibility = "ADMIN" | "APP" | "BOTH";
export type VipPostEndVisibility = "ADMIN" | "BOTH";
export type VipRole = "TRADER" | "SPECTATOR";
export type VipChatRole = "ADMIN" | "TRADER" | "SPECTATOR";
export type VipParticipantStatus = "JOINED" | "BREACHED" | "DISQUALIFIED" | "REFUNDED";
export type VipJoinRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type VipLifecycleAction = "START" | "PAUSE" | "RESUME" | "END" | "ARCHIVE" | "CANCEL" | "DELETE";

export interface VipBattle {
  id: string;
  title: string;
  tier: VipBattleTier;
  mode: VipBattleMode;
  visibility: VipBattleVisibility;
  post_end_visibility: VipPostEndVisibility;
  status: VipBattleStatus;
  starting_capital_inr: number;
  leverage: number;
  duration_seconds: number;
  remaining_seconds: number;
  paused_remaining_sec: number | null;
  join_deadline: string | null;
  trader_seat_cap: number;
  spectator_seat_cap: number;
  require_approval: boolean;
  auto_join: boolean;
  entry_fee_bp: number;
  allowed_symbols: string[];
  rules_json: Record<string, unknown>;
  pass_version: number;
  rules_locked: boolean;
  trader_pass_hash: string;
  spectator_pass_hash: string;
  starts_at: string | null;
  ends_at: string | null;
  ended_at: string | null;
  settled_at: string | null;
  archived_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface VipParticipant {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: VipRole;
  status: VipParticipantStatus;
  entry_fee_paid: number;
  breach_count: number;
  breach_reason: string | null;
  breach_at: string | null;
  joined_at: string;
}

export interface VipJoinRequest {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: VipRole;
  status: VipJoinRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface VipSnapshot {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: VipRole;
  rank: number;
  pnl: number;
  final_balance: number;
  trades_count: number;
  created_at: string;
}

export interface VipChatMessage {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: VipChatRole;
  message: string;
  is_system: boolean;
  is_warning: boolean;
  is_breach: boolean;
  created_at: string;
}

export interface VipCreateBattleInput {
  title: string;
  tier: VipBattleTier;
  mode: VipBattleMode;
  visibility: VipBattleVisibility;
  starting_capital_inr: number;
  leverage: number;
  duration_seconds: number;
  join_deadline?: string | null;
  trader_seat_cap: number;
  spectator_seat_cap: number;
  require_approval: boolean;
  auto_join: boolean;
  entry_fee_bp: number;
  allowed_symbols: string[];
  rules_json: Record<string, unknown>;
  trader_pass: string;
  spectator_pass: string;
}

export interface VipJoinInput {
  battleId: string;
  userId: string;
  nickname: string;
  passcode: string;
}

export interface VipJoinResult {
  ok: boolean;
  role?: VipRole;
  status?: "JOINED" | "PENDING";
  participant?: VipParticipant;
  request?: VipJoinRequest;
  error?: string;
}

