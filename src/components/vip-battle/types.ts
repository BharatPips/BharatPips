"use client";

export interface VipBattleRow {
  id: string;
  title: string;
  tier: "BEGINNER" | "PRO" | "ELITE";
  mode: "SIMPLE" | "PRO_DD";
  visibility: "ADMIN" | "APP" | "BOTH";
  post_end_visibility: "ADMIN" | "BOTH";
  status: "LOBBY" | "LIVE" | "PAUSED" | "LOCKING" | "SETTLING" | "ENDED" | "ARCHIVED" | "CANCELLED";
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
  starts_at: string | null;
  ends_at: string | null;
  ended_at: string | null;
  settled_at: string | null;
  archived_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface VipParticipantRow {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "TRADER" | "SPECTATOR";
  status: "JOINED" | "BREACHED" | "DISQUALIFIED" | "REFUNDED";
  entry_fee_paid: number;
  breach_count: number;
  breach_reason: string | null;
  breach_at: string | null;
  joined_at: string;
}

export interface VipJoinRequestRow {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "TRADER" | "SPECTATOR";
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface VipSnapshotRow {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "TRADER" | "SPECTATOR";
  rank: number;
  pnl: number;
  final_balance: number;
  trades_count: number;
  created_at: string;
}

export interface VipChatRow {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "ADMIN" | "TRADER" | "SPECTATOR";
  message: string;
  is_system: boolean;
  is_warning: boolean;
  is_breach: boolean;
  created_at: string;
}

export interface VipAuthInfo {
  userId: string;
  email: string;
  isAdmin: boolean;
  token: string;
}

let cachedVipAuth: VipAuthInfo | null = null;

function extractBpIdFromStorage(): string {
  try {
    const keys = ["bp_user_id", "currentUserId", "bp_current_user_id"];
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v && /^#?BP\d+$/i.test(v.trim())) return v.trim().replace(/^#/, "").toUpperCase();
    }
    const stateRaw = localStorage.getItem("bp_platform_state") || localStorage.getItem("bp_state_v1");
    if (stateRaw) {
      const st = JSON.parse(stateRaw);
      const uid = st?.currentUserId || st?.activeUserId || st?.authUser?.user_id;
      if (uid && /^#?BP\d+$/i.test(String(uid).trim())) return String(uid).trim().replace(/^#/, "").toUpperCase();
    }
  } catch {}
  return "";
}

export async function getVipAuth(propUserId?: string, propEmail?: string): Promise<VipAuthInfo> {
  let token = "";
  let userId = "";
  let email = "";
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith("sb-") && k.endsWith("-auth-token"));
    for (const k of keys) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const t = parsed?.access_token || parsed?.currentSession?.access_token || "";
      if (t) {
        token = String(t);
        const u = parsed?.user || parsed?.currentSession?.user || {};
        email = String(u.email || "").trim().toLowerCase();
        const metaUid = String(u.user_metadata?.bp_user_id || u.user_metadata?.user_id || "").trim().toUpperCase();
        if (metaUid && !metaUid.includes("-")) userId = metaUid;
        break;
      }
    }
  } catch {}

  if (!email) email = String(propEmail || localStorage.getItem("bp_current_email") || "").trim().toLowerCase();

  if (!userId || userId.includes("-")) userId = extractBpIdFromStorage();
  if (!userId && propUserId && !String(propUserId).includes("-")) {
    userId = String(propUserId).trim().toUpperCase();
  }

  // Profile lookup by email (DB se BP*** ID resolve)
  if ((!userId || userId.includes("-")) && email) {
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (url && key) {
        const res = await fetch(
          `${url}/rest/v1/profiles?email=ilike.${encodeURIComponent(email)}&select=user_id&limit=1`,
          { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" }
        );
        const rows = await res.json();
        const dbUid = String(rows?.[0]?.user_id || "").trim().toUpperCase();
        if (dbUid && /^BP\d+$/i.test(dbUid)) userId = dbUid;
      }
    } catch {}
  }

  if (!userId && email === "bharatpipsofficial@gmail.com") userId = "BP001";

  const { isVipOwnerAdmin } = await import("@/lib/vip-battle/auth");
  const result = { userId, email, isAdmin: isVipOwnerAdmin(userId, email), token };
  cachedVipAuth = result;
  return result;
}

export async function vipFetch<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; token?: string } = {}
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const auth = cachedVipAuth || (await getVipAuth());
  const token = opts.token ?? auth.token;
  try {
    const res = await fetch(path, {
      method: opts.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(auth.userId ? { "x-bp-user-id": auth.userId } : {}),
        ...(auth.email ? { "x-bp-email": auth.email } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data, error: res.ok ? undefined : data?.error };
  } catch (e) {
    return { ok: false, status: 0, data: null, error: (e as Error).message };
  }
}



