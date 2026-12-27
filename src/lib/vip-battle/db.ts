import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import type {
  VipBattle,
  VipParticipant,
  VipJoinRequest,
  VipSnapshot,
  VipChatMessage,
  VipCreateBattleInput,
  VipLifecycleAction,
} from "@/lib/vip-battle/types";

const URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
if (typeof process !== "undefined" && process.env.NODE_ENV !== "production") {
  console.log("[vip-battle/db] ENV CHECK", {
    hasUrl: !!URL,
    urlLen: URL.length,
    hasAnon: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    hasService: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    serviceLen: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").length,
  });
}
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!URL || !ANON) {
  // Don't throw at import time (build), just log
  console.warn("[vip-battle/db] Supabase env missing");
}

export function getServiceClient(): SupabaseClient {
  const key = SERVICE;
  if (!URL || !key) {
    console.error("[vip-battle/db] Missing Supabase env", {
      hasUrl: !!URL,
      hasService: !!SERVICE,
      hasAnon: !!ANON,
      serviceLen: SERVICE.length,
      urlLen: URL.length,
    });
    throw new Error("VIP Battle: SUPABASE_SERVICE_ROLE_KEY missing on server");
  }
  return createClient(URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getUserClient(token: string): SupabaseClient {
  return createClient(URL, ANON, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface AuthContext {
  ok: boolean;
  userId?: string;
  email?: string;
  isAdmin?: boolean;
  error?: string;
  status?: number;
}

export async function authenticate(req: Request): Promise<AuthContext> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return { ok: false, error: "Missing bearer token", status: 401 };
  if (!URL || !ANON) return { ok: false, error: "Supabase env missing", status: 500 };

  try {
    const sb = getUserClient(token);
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data?.user) return { ok: false, error: "Unauthorized", status: 401 };
    const email = (data.user.email || "").toLowerCase();
    let userId = String(data.user.user_metadata?.bp_user_id || data.user.user_metadata?.user_id || "").trim().toUpperCase();

    // 1. Profile lookup by email (needs GRANT on profiles to service_role)
    if (!userId || userId.includes("-")) {
      try {
        const svc = getServiceClient();
        const { data: profs, error: pErr } = await svc
          .from("profiles")
          .select("user_id,email")
          .ilike("email", email)
          .limit(1);
        if (pErr) {
          console.error("[vip-battle/auth] profiles lookup error:", pErr.message);
        } else if (Array.isArray(profs) && profs.length > 0) {
          const pid = String(profs[0]?.user_id || "").trim().toUpperCase();
          if (pid && !pid.includes("-")) userId = pid;
        }
      } catch (err) {
        console.error("[vip-battle/auth] profiles lookup exception:", err);
      }
    }

    // 2. Fallback: client sent x-bp-user-id header (BP***)
    if (!userId || userId.includes("-")) {
      const headerUid = String(req.headers.get("x-bp-user-id") || "").trim().toUpperCase();
      if (/^BP\d+$/i.test(headerUid)) userId = headerUid;
    }

    // 3. Admin email fallback
    if ((!userId || userId.includes("-")) && email === "bharatpipsofficial@gmail.com") {
      userId = "BP001";
    }

    // 4. Last fallback
    if (!userId || userId.includes("-")) {
      const metaId = String(data.user.id || "").slice(0, 6).toUpperCase();
      userId = `BP${metaId}`;
    }

    const isAdmin = isVipOwnerAdmin(userId, email);
    return { ok: true, userId, email, isAdmin };
  } catch (e) {
    console.error("[vip-battle/auth] error:", e);
    return { ok: false, error: "Auth failed", status: 401 };
  }
}

// ============================================
// Battles
// ============================================

export async function listBattles(opts: {
  isAdmin: boolean;
  visibility?: "APP" | "ADMIN" | "BOTH";
  includeEnded?: boolean;
  postEndVisibility?: "ADMIN" | "BOTH";
}): Promise<VipBattle[]> {
  const sb = getServiceClient();
  let q = sb.from("vip_battles").select("*").order("created_at", { ascending: false });

  if (!opts.isAdmin) {
    q = q.in("visibility", ["APP", "BOTH"]);
  }
  if (opts.visibility) {
    q = q.eq("visibility", opts.visibility);
  }

  const { data, error } = await q;
  if (error) throw new Error(error.message);

  let rows = (data || []) as VipBattle[];
  if (!opts.isAdmin) {
    rows = rows.filter((b) => b.status !== "ENDED" && b.status !== "ARCHIVED");
  }
  return rows;
}

export async function getBattle(id: string): Promise<VipBattle | null> {
  const sb = getServiceClient();
  const { data, error } = await sb.from("vip_battles").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as VipBattle) || null;
}

export async function createBattle(input: VipCreateBattleInput, adminId: string, traderHash: string, spectatorHash: string): Promise<VipBattle> {
  const sb = getServiceClient();
  const row = {
    title: input.title,
    tier: input.tier,
    mode: input.mode,
    visibility: input.visibility,
    post_end_visibility: "BOTH",
    status: "LOBBY",
    starting_capital_inr: input.starting_capital_inr,
    leverage: input.leverage,
    duration_seconds: input.duration_seconds,
    remaining_seconds: input.duration_seconds,
    join_deadline: input.join_deadline ?? null,
    trader_seat_cap: input.trader_seat_cap,
    spectator_seat_cap: input.spectator_seat_cap,
    require_approval: input.require_approval,
    auto_join: input.auto_join,
    entry_fee_bp: input.entry_fee_bp,
    allowed_symbols: input.allowed_symbols,
    rules_json: input.rules_json,
    trader_pass_hash: traderHash,
    spectator_pass_hash: spectatorHash,
    pass_version: 1,
    rules_locked: false,
    created_by: adminId,
  };
  const { data, error } = await sb.from("vip_battles").insert(row).select("*").single();
  if (error) throw new Error(error.message);
  return data as VipBattle;
}

export async function updateBattleLifecycle(id: string, action: VipLifecycleAction, adminId: string): Promise<VipBattle> {
  const sb = getServiceClient();
  const battle = await getBattle(id);
  if (!battle) throw new Error("Battle not found");

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {};

  switch (action) {
    case "START":
      patch.status = "LIVE";
      patch.starts_at = now;
      patch.ends_at = new Date(Date.now() + battle.duration_seconds * 1000).toISOString();
      break;
    case "PAUSE": {
      const endsMs = battle.ends_at ? new Date(battle.ends_at).getTime() : 0;
      const rem = endsMs > Date.now() ? Math.max(0, Math.floor((endsMs - Date.now()) / 1000)) : Number(battle.remaining_seconds) || 0;
      patch.status = "PAUSED";
      patch.paused_remaining_sec = rem;
      patch.remaining_seconds = rem;
      break;
    }
    case "RESUME": {
      const rem = Number(battle.paused_remaining_sec ?? battle.remaining_seconds) || 0;
      patch.status = "LIVE";
      patch.paused_remaining_sec = null;
      patch.remaining_seconds = rem;
      patch.ends_at = new Date(Date.now() + rem * 1000).toISOString();
      break;
    }
    case "END":
      patch.status = "ENDED";
      patch.ended_at = now;
      patch.remaining_seconds = 0;
      break;
    case "ARCHIVE":
      patch.status = "ARCHIVED";
      patch.archived_at = now;
      break;
    case "CANCEL":
      patch.status = "CANCELLED";
      patch.ended_at = now;
      break;
    case "DELETE":
      // handled separately
      break;
  }

  if (action === "DELETE") {
    const { error } = await sb.from("vip_battles").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return battle;
  }

  const { data, error } = await sb.from("vip_battles").update(patch).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);
  return data as VipBattle;
}

export async function updatePostEndVisibility(id: string, value: "ADMIN" | "BOTH"): Promise<VipBattle> {
  const sb = getServiceClient();
  const { data, error } = await sb.from("vip_battles").update({ post_end_visibility: value }).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);
  return data as VipBattle;
}

export async function rotatePasscodes(id: string, traderHash: string, spectatorHash: string): Promise<VipBattle> {
  const sb = getServiceClient();
  const battle = await getBattle(id);
  if (!battle) throw new Error("Battle not found");
  const { data, error } = await sb
    .from("vip_battles")
    .update({ trader_pass_hash: traderHash, spectator_pass_hash: spectatorHash, pass_version: battle.pass_version + 1 })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as VipBattle;
}

// ============================================
// Participants
// ============================================

export async function listParticipants(battleId: string): Promise<VipParticipant[]> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_participants")
    .select("*")
    .eq("battle_id", battleId)
    .order("joined_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as VipParticipant[];
}

export async function getParticipant(battleId: string, userId: string): Promise<VipParticipant | null> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_participants")
    .select("*")
    .eq("battle_id", battleId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as VipParticipant) || null;
}

export async function countSeats(battleId: string, role: "TRADER" | "SPECTATOR"): Promise<number> {
  const sb = getServiceClient();
  const { count, error } = await sb
    .from("vip_battle_participants")
    .select("*", { count: "exact", head: true })
    .eq("battle_id", battleId)
    .eq("role", role)
    .eq("status", "JOINED");
  if (error) throw new Error(error.message);
  return count || 0;
}

export async function createParticipant(input: {
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "TRADER" | "SPECTATOR";
  entry_fee_paid: number;
}): Promise<VipParticipant> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_participants")
    .insert({
      battle_id: input.battle_id,
      user_id: input.user_id,
      nickname: input.nickname,
      role: input.role,
      status: "JOINED",
      entry_fee_paid: input.entry_fee_paid,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as VipParticipant;
}

export async function kickParticipant(battleId: string, userId: string): Promise<void> {
  const sb = getServiceClient();
  const { error } = await sb
    .from("vip_battle_participants")
    .update({ status: "REFUNDED" })
    .eq("battle_id", battleId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function markBreach(battleId: string, userId: string, reason: string): Promise<void> {
  const sb = getServiceClient();
  const { data: p } = await sb
    .from("vip_battle_participants")
    .select("breach_count")
    .eq("battle_id", battleId)
    .eq("user_id", userId)
    .maybeSingle();
  const nextCount = (p?.breach_count || 0) + 1;
  const { error } = await sb
    .from("vip_battle_participants")
    .update({
      status: "BREACHED",
      breach_count: nextCount,
      breach_reason: reason,
      breach_at: new Date().toISOString(),
    })
    .eq("battle_id", battleId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

// ============================================
// Join Requests
// ============================================

export async function listJoinRequests(battleId: string, status?: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"): Promise<VipJoinRequest[]> {
  const sb = getServiceClient();
  let q = sb.from("vip_battle_join_requests").select("*").eq("battle_id", battleId).order("created_at", { ascending: true });
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []) as VipJoinRequest[];
}

export async function getJoinRequest(battleId: string, userId: string, role: "TRADER" | "SPECTATOR"): Promise<VipJoinRequest | null> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_join_requests")
    .select("*")
    .eq("battle_id", battleId)
    .eq("user_id", userId)
    .eq("role", role)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as VipJoinRequest) || null;
}

export async function createJoinRequest(input: {
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "TRADER" | "SPECTATOR";
}): Promise<VipJoinRequest> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_join_requests")
    .insert({
      battle_id: input.battle_id,
      user_id: input.user_id,
      nickname: input.nickname,
      role: input.role,
      status: "PENDING",
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as VipJoinRequest;
}

export async function reviewJoinRequest(requestId: string, decision: "APPROVED" | "REJECTED", adminId: string): Promise<VipJoinRequest> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_join_requests")
    .update({ status: decision, reviewed_by: adminId, reviewed_at: new Date().toISOString() })
    .eq("id", requestId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as VipJoinRequest;
}

// ============================================
// Snapshots
// ============================================

export async function listSnapshots(battleId: string): Promise<VipSnapshot[]> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_snapshots")
    .select("*")
    .eq("battle_id", battleId)
    .order("rank", { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as VipSnapshot[];
}

export async function saveSnapshots(battleId: string, rows: Array<{ user_id: string; nickname: string; role: "TRADER" | "SPECTATOR"; rank: number; pnl: number; final_balance: number; trades_count: number }>): Promise<void> {
  const sb = getServiceClient();
  const payload = rows.map((r) => ({ ...r, battle_id: battleId }));
  const { error } = await sb.from("vip_battle_snapshots").upsert(payload, { onConflict: "battle_id,user_id" });
  if (error) throw new Error(error.message);
}

// ============================================
// Chat
// ============================================

export async function listChat(battleId: string, limit = 100): Promise<VipChatMessage[]> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_chat")
    .select("*")
    .eq("battle_id", battleId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data || []) as VipChatMessage[]).reverse();
}

export async function postChat(input: {
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "ADMIN" | "TRADER" | "SPECTATOR";
  message: string;
  is_system?: boolean;
  is_warning?: boolean;
  is_breach?: boolean;
}): Promise<VipChatMessage> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_chat")
    .insert({
      battle_id: input.battle_id,
      user_id: input.user_id,
      nickname: input.nickname,
      role: input.role,
      message: input.message,
      is_system: input.is_system ?? false,
      is_warning: input.is_warning ?? false,
      is_breach: input.is_breach ?? false,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as VipChatMessage;
}

// ============================================
// Audit
// ============================================

export async function logAudit(input: {
  battle_id?: string | null;
  admin_id: string;
  action: string;
  target?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    const sb = getServiceClient();
    await sb.from("vip_battle_audit_log").insert({
      battle_id: input.battle_id ?? null,
      admin_id: input.admin_id,
      action: input.action,
      target: input.target ?? null,
      details: input.details ?? null,
    });
  } catch {
    // Audit log failure should not break main flow
  }
}




export async function listMyParticipations(userId: string): Promise<VipParticipant[]> {
  const sb = getServiceClient();
  const { data, error } = await sb
    .from("vip_battle_participants")
    .select("*")
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return (data || []) as VipParticipant[];
}



export async function adjustBp(userId: string, deltaBp: number, reason: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const sb = getServiceClient();
    const { data: prof, error: fetchErr } = await sb.from("profiles").select("user_id, bp_balance").ilike("user_id", userId).maybeSingle();
    if (fetchErr) return { ok: false, error: fetchErr.message };
    if (!prof) return { ok: false, error: `Profile not found for ${userId}` };
    const current = Number(prof.bp_balance || 0);
    const next = current + deltaBp;
    if (next < 0) return { ok: false, error: `Insufficient BP (need ${Math.abs(deltaBp)}, have ${current})` };
    const { error: updErr } = await sb.from("profiles").update({ bp_balance: next }).ilike("user_id", userId);
    if (updErr) return { ok: false, error: updErr.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
