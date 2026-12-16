"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { createClient, SupabaseClient, User } from "@supabase/supabase-js";
import { pickNextLossPopup } from "@/data/lossPopups";

export type AppMode = "practice" | "competition" | "battle";
export type CompetitionStatus = "Draft" | "Open" | "Live" | "Freeze" | "Settled" | "Cancelled";

export interface KycDetails {
  fullName: string;
  aadhaarNumber: string;
  panNumber: string;
  email: string;
  mobile: string;
  cityState: string;
  instagramId?: string;
  status: "Unverified" | "Pending" | "Verified" | "Needs Fix";
  locked: boolean;
  adminNote?: string;
}

export interface WalletTx {
  id: string;
  type: "Topup" | "Entry" | "Refund" | "Reward" | "Bonus";
  amountBp: number;
  inrPaid?: number;
  couponUsed?: string;
  note: string;
  timestamp: string;
}

export interface CouponRule {
  code: string;
  discountType: "FLAT_INR" | "PERCENT";
  discountValue: number;
  maxDiscountInr?: number;
  minTopupInr: number;
  validUntil: string;
  maxTotalUses: number;
  usedCount: number;
  perUserLimit: number;
  active: boolean;
}

export interface CompetitionItem {
  id: string;
  title: string;
  status: CompetitionStatus;
  entryType: "Paid" | "FreeWithPass";
  entryBp: number;
  requiredPass?: string;
  prizePoolBp: number;
  maxEntries: number;
  minEntries: number;
  joinedIds: string[];
  waitlistIds: string[];
  startAt: string;
  endAt: string;
  rules: {
    maxLeverage: number;
    maxDailyDrawdownPct: number;
    maxTotalDrawdownPct: number;
    minTradingDays: number;
    profitTargetPct: number;
  };
  tieBreakerRule: string;
}

export interface BattlePlayer {
  userId: string;
  nickname: string;
  pnlPct: number;
  status: "Active" | "Breached";
}

export interface PrivateBattleRoom {
  roomId: string;
  title: string;
  maxPlayers: number;
  startingCapitalBp: number;
  durationLabel: string;
  players: BattlePlayer[];
}

export interface TraderProfile {
  userId: string;
  nickname: string;
  avatarId: string;
  tradingStyle: string;
  roleTitle: string;
  bpBalance: number;
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
  likes: number;
  likedByMe: boolean;
  goalTitle: string;
  goalProgressPct: number;
  drawdownAlertPct: number;
  publicReports: boolean;
  kyc: KycDetails;
}

export interface SupportMessage {
  id: string;
  senderRole: "user" | "admin";
  senderId: string;
  text: string;
  timestamp: string;
}

export interface PlatformState {
  currentUserId: string;
  activeMode: AppMode;
  users: Record<string, TraderProfile>;
  friends: string[];
  incomingRequests: string[];
  walletLedger: Record<string, WalletTx[]>;
  coupons: CouponRule[];
  userCouponUsage: Record<string, Record<string, number>>;
  competitions: CompetitionItem[];
  battles: PrivateBattleRoom[];
  supportThreads: Record<string, SupportMessage[]>;
  userMsgTimestamps: Record<string, number[]>;
  recentLossPopupIndices: number[];
  activeLossPopup: { message: string; ruleBreached?: string } | null;
  adminAuditLogs: { id: string; action: string; timestamp: string }[];
}

const ROOT_ADMIN_EMAIL = "bharatpipsofficial@gmail.com";

let cachedSupabaseClient: SupabaseClient | null | undefined;

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedSupabaseClient !== undefined) return cachedSupabaseClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    cachedSupabaseClient = null;
    return null;
  }
  cachedSupabaseClient = createClient(url, key);
  return cachedSupabaseClient;
}

function createEmptyState(): PlatformState {
  return {
    currentUserId: "",
    activeMode: "competition",
    users: {},
    friends: [],
    incomingRequests: [],
    walletLedger: {},
    coupons: [],
    userCouponUsage: {},
    competitions: [],
    battles: [],
    supportThreads: {},
    userMsgTimestamps: {},
    recentLossPopupIndices: [],
    activeLossPopup: null,
    adminAuditLogs: [],
  };
}

export interface ProfileUpdatePayload {
  nickname: string;
  avatarId: string;
  tradingStyle: string;
  goalTitle: string;
  goalProgressPct: number;
  drawdownAlertPct: number;
  publicReports: boolean;
}

interface PlatformContextValue {
  state: PlatformState;
  authUser: User | null;
  authLoading: boolean;
  isRootAdmin: boolean;
  rootAdminEmail: string;
  supabaseConnected: boolean;
  sendRegisterOtp: (email: string) => Promise<{ ok: boolean; error?: string }>;
  verifyRegisterOtpAndCreateAccount: (
    email: string,
    otpToken: string,
    password: string
  ) => Promise<{ ok: boolean; accountNumber?: string; error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  sendForgotPasswordOtp: (email: string) => Promise<{ ok: boolean; error?: string }>;
  verifyOtpAndResetPassword: (
    email: string,
    otpToken: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOutUser: () => Promise<void>;
  refreshAllFromSupabase: () => Promise<void>;
  setMode: (mode: AppMode) => void;
  updateProfileDetails: (payload: ProfileUpdatePayload) => Promise<{ ok: boolean; error?: string }>;
  toggleProfileLike: (targetUserId: string) => Promise<{ ok: boolean; message?: string }>;
  submitKyc: (payload: Omit<KycDetails, "status" | "locked" | "adminNote">) => Promise<{ ok: boolean; error?: string }>;
  adminSetKycStatus: (userId: string, status: KycDetails["status"], adminNote?: string) => Promise<void>;
  topupWallet: (inrAmount: number, couponCode?: string) => Promise<{ ok: boolean; error?: string; finalInr?: number; bpCredited?: number }>;
  createCoupon: (coupon: Omit<CouponRule, "usedCount">) => Promise<void>;
  joinCompetition: (compId: string) => Promise<{ ok: boolean; message: string }>;
  transitionCompetitionStatus: (compId: string, nextStatus: CompetitionStatus) => Promise<{ ok: boolean; message: string }>;
  createCompetition: (comp: Omit<CompetitionItem, "id" | "joinedIds" | "waitlistIds">) => Promise<void>;
  triggerLossCheck: (lossPct: number, ruleLabel?: string) => void;
  dismissLossPopup: () => void;
  sendFriendRequest: (targetUserIdOrNick: string) => { ok: boolean; message: string };
  acceptFriendRequest: (fromUserId: string) => void;
  createPrivateBattle: (title: string, maxPlayers: number, startingCapitalBp: number, invitedIds: string[]) => Promise<{ ok: boolean; message: string }>;
  sendSupportMessage: (threadUserId: string, asAdmin: boolean, text: string) => Promise<{ ok: boolean; error?: string }>;
  getRemainingUserMessages4h: (userId: string) => number;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PlatformState>(() => createEmptyState());
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [nowMs, setNowMs] = useState<number>(0);
  const [supabaseConnected, setSupabaseConnected] = useState<boolean>(false);

  const isRootAdmin = (authUser?.email || "").toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();

  const ensureProfileForEmail = async (
    sb: SupabaseClient,
    email: string
  ): Promise<{ userId?: string; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    const { data: existing, error: selErr } = await sb
      .from("profiles")
      .select("user_id")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (selErr) return { error: `Profile lookup error: ${selErr.message}` };
    if (existing?.user_id) {
      return { userId: existing.user_id as string };
    }

    const { data: allProfiles, error: listErr } = await sb.from("profiles").select("user_id");
    if (listErr) return { error: `Profile list error: ${listErr.message}` };

    let maxNum = 0;
    for (const row of allProfiles || []) {
      const m = /^BP(\d+)$/i.exec(row.user_id || "");
      if (m) {
        const num = parseInt(m[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
    const nextId = `BP${String(maxNum + 1).padStart(3, "0")}`;
    const defaultNick = (cleanEmail.split("@")[0] || nextId).replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 18) || nextId;

    const { error: insErr } = await sb.from("profiles").insert({
      user_id: nextId,
      email: cleanEmail,
      nickname: defaultNick,
      avatar_id: "bull-crest",
      trading_style: "Intraday",
      role_title: cleanEmail === ROOT_ADMIN_EMAIL ? "Galaxy Root Admin" : "Trader",
      bp_balance: 0,
      wins: 0,
      losses: 0,
      streak: 0,
      best_streak: 0,
      likes: 0,
      goal_title: "",
      goal_progress_pct: 0,
      drawdown_alert_pct: 5,
      public_reports: true,
      kyc_status: "Unverified",
      kyc_locked: false,
      kyc_data: { email: cleanEmail },
    });

    if (insErr) return { error: `Profile save error: ${insErr.message}` };
    return { userId: nextId };
  };

  const refreshAllFromSupabase = async (activeEmail?: string) => {
    const sb = getSupabaseClient();
    if (!sb) return;

    const [profRes, likesRes, ledgerRes, coupRes, compRes, batRes, msgRes, audRes] = await Promise.all([
      sb.from("profiles").select("*").order("user_id", { ascending: true }),
      sb.from("profile_likes").select("target_user_id, liker_user_id, liked_at").order("liked_at", { ascending: false }),
      sb.from("wallet_ledger").select("*").order("created_at", { ascending: false }),
      sb.from("coupons").select("*").order("created_at", { ascending: false }),
      sb.from("competitions").select("*").order("created_at", { ascending: false }),
      sb.from("private_battles").select("*").order("created_at", { ascending: false }),
      sb.from("support_messages").select("*").order("created_at", { ascending: true }),
      sb.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(40),
    ]);

    const usersMap: Record<string, TraderProfile> = {};
    let matchedCurrentId = "";
    const likedTargetsByMe = new Set<string>();

    for (const p of profRes.data || []) {
      const kd = (p.kyc_data || {}) as Partial<KycDetails>;
      usersMap[p.user_id] = {
        userId: p.user_id,
        nickname: p.nickname,
        avatarId: p.avatar_id || "bull-crest",
        tradingStyle: p.trading_style || "Intraday",
        roleTitle: p.role_title || "Trader",
        bpBalance: Number(p.bp_balance || 0),
        wins: Number(p.wins || 0),
        losses: Number(p.losses || 0),
        streak: Number(p.streak || 0),
        bestStreak: Number(p.best_streak || p.streak || 0),
        likes: Number(p.likes || 0),
        likedByMe: false,
        goalTitle: p.goal_title || "",
        goalProgressPct: Number(p.goal_progress_pct || 0),
        drawdownAlertPct: Number(p.drawdown_alert_pct || 5),
        publicReports: p.public_reports !== false,
        kyc: {
          fullName: kd.fullName || "",
          aadhaarNumber: kd.aadhaarNumber || "",
          panNumber: kd.panNumber || "",
          email: kd.email || p.email || "",
          mobile: kd.mobile || "",
          cityState: kd.cityState || "",
          instagramId: kd.instagramId || "",
          status: (p.kyc_status as KycDetails["status"]) || "Unverified",
          locked: Boolean(p.kyc_locked),
          adminNote: kd.adminNote,
        },
      };
      if (activeEmail && (p.email || "").toLowerCase() === activeEmail.toLowerCase()) {
        matchedCurrentId = p.user_id;
      }
    }

    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    for (const lk of likesRes.data || []) {
      const likedMs = new Date(lk.liked_at).getTime();
      if (matchedCurrentId && lk.liker_user_id === matchedCurrentId && likedMs > cutoff24h) {
        likedTargetsByMe.add(lk.target_user_id);
      }
    }
    for (const uid of Object.keys(usersMap)) {
      usersMap[uid].likedByMe = likedTargetsByMe.has(uid);
    }

    const ledgerMap: Record<string, WalletTx[]> = {};
    for (const tx of ledgerRes.data || []) {
      if (!ledgerMap[tx.user_id]) ledgerMap[tx.user_id] = [];
      ledgerMap[tx.user_id].push({
        id: tx.id,
        type: tx.tx_type as WalletTx["type"],
        amountBp: Number(tx.amount_bp || 0),
        inrPaid: tx.inr_paid ?? undefined,
        couponUsed: tx.coupon_code ?? undefined,
        note: tx.note || "",
        timestamp: new Date(tx.created_at).toLocaleString(),
      });
    }

    const couponsList: CouponRule[] = (coupRes.data || []).map((c) => ({
      code: c.code,
      discountType: c.discount_type as CouponRule["discountType"],
      discountValue: Number(c.discount_value || 0),
      maxDiscountInr: c.max_discount_inr ?? undefined,
      minTopupInr: Number(c.min_topup_inr || 50),
      validUntil: c.valid_until,
      maxTotalUses: Number(c.max_total_uses || 100),
      usedCount: Number(c.used_count || 0),
      perUserLimit: Number(c.per_user_limit || 1),
      active: Boolean(c.active),
    }));

    const compsList: CompetitionItem[] = (compRes.data || []).map((c) => {
      const r = (c.rules || {}) as Partial<CompetitionItem["rules"]>;
      return {
        id: c.id,
        title: c.title,
        status: c.status as CompetitionStatus,
        entryType: c.entry_type as CompetitionItem["entryType"],
        entryBp: Number(c.entry_bp || 0),
        requiredPass: c.required_pass ?? undefined,
        prizePoolBp: Number(c.prize_pool_bp || 0),
        maxEntries: Number(c.max_entries || 100),
        minEntries: Number(c.min_entries || 2),
        joinedIds: c.joined_ids || [],
        waitlistIds: c.waitlist_ids || [],
        startAt: c.start_at || "",
        endAt: c.end_at || "",
        rules: {
          maxLeverage: Number(r.maxLeverage || 15),
          maxDailyDrawdownPct: Number(r.maxDailyDrawdownPct || 5),
          maxTotalDrawdownPct: Number(r.maxTotalDrawdownPct || 10),
          minTradingDays: Number(r.minTradingDays || 1),
          profitTargetPct: Number(r.profitTargetPct || 10),
        },
        tieBreakerRule: c.tie_breaker_rule || "",
      };
    });

    const battlesList: PrivateBattleRoom[] = (batRes.data || []).map((b) => ({
      roomId: b.room_id,
      title: b.title,
      maxPlayers: Number(b.max_players || 10),
      startingCapitalBp: Number(b.starting_capital_bp || 1000),
      durationLabel: b.duration_label || "Live",
      players: (b.players || []) as BattlePlayer[],
    }));

    const threadsMap: Record<string, SupportMessage[]> = {};
    const msgTimestampsMap: Record<string, number[]> = {};
    for (const m of msgRes.data || []) {
      if (!threadsMap[m.thread_user_id]) threadsMap[m.thread_user_id] = [];
      threadsMap[m.thread_user_id].push({
        id: m.id,
        senderRole: m.sender_role as "user" | "admin",
        senderId: m.sender_id,
        text: m.body,
        timestamp: new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
      if (m.sender_role === "user") {
        if (!msgTimestampsMap[m.thread_user_id]) msgTimestampsMap[m.thread_user_id] = [];
        msgTimestampsMap[m.thread_user_id].push(new Date(m.created_at).getTime());
      }
    }

    const audits = (audRes.data || []).map((a) => ({
      id: a.id,
      action: a.action,
      timestamp: new Date(a.created_at).toLocaleTimeString(),
    }));

    setState((prev) => ({
      ...prev,
      currentUserId: matchedCurrentId || prev.currentUserId,
      users: usersMap,
      walletLedger: ledgerMap,
      coupons: couponsList,
      competitions: compsList,
      battles: battlesList,
      supportThreads: threadsMap,
      userMsgTimestamps: msgTimestampsMap,
      adminAuditLogs: audits,
    }));
  };

  useEffect(() => {
    setNowMs(Date.now());
    const sb = getSupabaseClient();
    setSupabaseConnected(Boolean(sb));
    if (!sb) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;

    sb.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const u = data.session?.user ?? null;
      setAuthUser(u);
      if (u?.email) {
        const prof = await ensureProfileForEmail(sb, u.email);
        if (prof.userId) setState((prev) => ({ ...prev, currentUserId: prof.userId! }));
        await refreshAllFromSupabase(u.email);
      }
      setAuthLoading(false);
    });

    const { data: sub } = sb.auth.onAuthStateChange(async (_event, session) => {
      const u = session?.user ?? null;
      setAuthUser(u);
      if (u?.email) {
        const prof = await ensureProfileForEmail(sb, u.email);
        if (prof.userId) setState((prev) => ({ ...prev, currentUserId: prof.userId! }));
        await refreshAllFromSupabase(u.email);
      } else {
        setState(createEmptyState());
      }
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const sendRegisterOtp: PlatformContextValue["sendRegisterOtp"] = async (email) => {
    const sb = getSupabaseClient();
    if (!sb) return { ok: false, error: "Supabase connected nahi hai." };
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return { ok: false, error: "Email address zaroori hai." };

    const { error } = await sb.auth.signInWithOtp({
      email: cleanEmail,
      options: { shouldCreateUser: true },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  const verifyRegisterOtpAndCreateAccount: PlatformContextValue["verifyRegisterOtpAndCreateAccount"] = async (
    email,
    otpToken,
    password
  ) => {
    const sb = getSupabaseClient();
    if (!sb) return { ok: false, error: "Supabase connected nahi hai." };
    const cleanEmail = email.trim().toLowerCase();
    if (!otpToken.trim()) return { ok: false, error: "Email par aaya OTP code daalein." };
    if (password.length < 6) return { ok: false, error: "Password kam se kam 6 characters ka hona chahiye." };

    let verifyRes = await sb.auth.verifyOtp({
      email: cleanEmail,
      token: otpToken.trim(),
      type: "email",
    });

    if (verifyRes.error) {
      verifyRes = await sb.auth.verifyOtp({
        email: cleanEmail,
        token: otpToken.trim(),
        type: "signup",
      });
    }

    if (verifyRes.error) {
      return { ok: false, error: verifyRes.error.message };
    }

    const { error: pwErr } = await sb.auth.updateUser({ password });
    if (pwErr) {
      return { ok: false, error: `Password set error: ${pwErr.message}` };
    }

    const targetEmail = (verifyRes.data.user?.email || cleanEmail).toLowerCase();
    const prof = await ensureProfileForEmail(sb, targetEmail);
    if (prof.error || !prof.userId) {
      return { ok: false, error: prof.error || "Account number generate nahi ho paya." };
    }

    setAuthUser(verifyRes.data.user);
    setState((prev) => ({ ...prev, currentUserId: prof.userId! }));
    await refreshAllFromSupabase(targetEmail);
    return { ok: true, accountNumber: prof.userId };
  };

  const signInWithEmail: PlatformContextValue["signInWithEmail"] = async (email, password) => {
    const sb = getSupabaseClient();
    if (!sb) return { ok: false, error: "Supabase connected nahi hai." };
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) return { ok: false, error: error.message };
    if (data.user?.email) {
      const prof = await ensureProfileForEmail(sb, data.user.email);
      if (prof.error || !prof.userId) {
        return { ok: false, error: prof.error || "Profile load nahi ho paya." };
      }
      setAuthUser(data.user);
      setState((prev) => ({ ...prev, currentUserId: prof.userId! }));
      await refreshAllFromSupabase(data.user.email);
    }
    return { ok: true };
  };

  const sendForgotPasswordOtp: PlatformContextValue["sendForgotPasswordOtp"] = async (email) => {
    const sb = getSupabaseClient();
    if (!sb) return { ok: false, error: "Supabase connected nahi hai." };
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return { ok: false, error: "Registered email address daalein." };

    const { error } = await sb.auth.signInWithOtp({
      email: cleanEmail,
      options: { shouldCreateUser: false },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  const verifyOtpAndResetPassword: PlatformContextValue["verifyOtpAndResetPassword"] = async (
    email,
    otpToken,
    newPassword
  ) => {
    const sb = getSupabaseClient();
    if (!sb) return { ok: false, error: "Supabase connected nahi hai." };
    const cleanEmail = email.trim().toLowerCase();
    if (!otpToken.trim()) return { ok: false, error: "Email par aaya OTP daalein." };
    if (newPassword.length < 6) return { ok: false, error: "Naya password kam se kam 6 characters ka hona chahiye." };

    const { data: verifyData, error: verifyErr } = await sb.auth.verifyOtp({
      email: cleanEmail,
      token: otpToken.trim(),
      type: "email",
    });
    if (verifyErr) return { ok: false, error: verifyErr.message };

    const { error: passErr } = await sb.auth.updateUser({ password: newPassword });
    if (passErr) return { ok: false, error: passErr.message };

    const prof = await ensureProfileForEmail(sb, cleanEmail);
    if (prof.error || !prof.userId) {
      return { ok: false, error: prof.error || "Profile sync error." };
    }

    if (verifyData.user) setAuthUser(verifyData.user);
    setState((prev) => ({ ...prev, currentUserId: prof.userId! }));
    await refreshAllFromSupabase(cleanEmail);
    return { ok: true };
  };

  const signOutUser = async () => {
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut();
    setAuthUser(null);
    setState(createEmptyState());
  };

  const updateProfileDetails: PlatformContextValue["updateProfileDetails"] = async (payload) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const existing = state.users[uid];
    if (!sb || !existing) return { ok: false, error: "Profile ready nahi hai." };

    const cleanNick = payload.nickname.trim().slice(0, 24) || existing.nickname;
    const nextGoalPct = Math.max(0, Math.min(100, Math.round(Number(payload.goalProgressPct) || 0)));
    const nextDdAlert = Math.max(1, Math.min(50, Number(payload.drawdownAlertPct) || 5));

    const { data, error } = await sb
      .from("profiles")
      .update({
        nickname: cleanNick,
        avatar_id: payload.avatarId || existing.avatarId,
        trading_style: payload.tradingStyle || existing.tradingStyle,
        goal_title: payload.goalTitle.trim(),
        goal_progress_pct: nextGoalPct,
        drawdown_alert_pct: nextDdAlert,
        public_reports: Boolean(payload.publicReports),
      })
      .eq("user_id", uid)
      .select("*")
      .maybeSingle();

    if (error) {
      return { ok: false, error: `SQL Save Error: ${error.message}` };
    }

    if (data) {
      setState((prev) => ({
        ...prev,
        users: {
          ...prev.users,
          [uid]: {
            ...existing,
            nickname: data.nickname ?? cleanNick,
            avatarId: data.avatar_id ?? payload.avatarId,
            tradingStyle: data.trading_style ?? payload.tradingStyle,
            goalTitle: data.goal_title ?? payload.goalTitle.trim(),
            goalProgressPct: Number(data.goal_progress_pct ?? nextGoalPct),
            drawdownAlertPct: Number(data.drawdown_alert_pct ?? nextDdAlert),
            publicReports: data.public_reports !== false,
          },
        },
      }));
    }

    await refreshAllFromSupabase(authUser?.email);
    return { ok: true };
  };

  const logAuditToDb = async (action: string) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.from("admin_audit_logs").insert({ id: `AUD-${Date.now()}`, action });
  };

  const setMode = (mode: AppMode) => setState((prev) => ({ ...prev, activeMode: mode }));

  const toggleProfileLike: PlatformContextValue["toggleProfileLike"] = async (targetUserId) => {
    const sb = getSupabaseClient();
    const likerId = state.currentUserId;
    const target = state.users[targetUserId];
    if (!target || !sb || !likerId) return { ok: false, message: "Profile ready nahi hai." };

    const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: recentLikes, error: chkErr } = await sb
      .from("profile_likes")
      .select("id, liked_at")
      .eq("target_user_id", targetUserId)
      .eq("liker_user_id", likerId)
      .gte("liked_at", cutoffIso)
      .limit(1);

    if (chkErr) return { ok: false, message: chkErr.message };

    if ((recentLikes && recentLikes.length > 0) || target.likedByMe) {
      await refreshAllFromSupabase(authUser?.email);
      return { ok: false, message: "24 hours mein 1 hi like allow hai." };
    }

    const { error: insErr } = await sb.from("profile_likes").insert({
      id: `LK-${likerId}-${targetUserId}-${Date.now()}`,
      target_user_id: targetUserId,
      liker_user_id: likerId,
      liked_at: new Date().toISOString(),
    });
    if (insErr) return { ok: false, message: insErr.message };

    const nextLikes = target.likes + 1;
    await sb.from("profiles").update({ likes: nextLikes }).eq("user_id", targetUserId);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true };
  };

  const submitKyc: PlatformContextValue["submitKyc"] = async (payload) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const existing = state.users[uid];
    if (!existing || !sb) return { ok: false, error: "User ya database ready nahi hai." };
    if (existing.kyc.locked && existing.kyc.status === "Verified") {
      return { ok: false, error: "KYC verified aur lock ho chuki hai. Change ke liye admin support se sampark karein." };
    }
    if (!payload.fullName.trim() || !payload.aadhaarNumber.trim() || !payload.panNumber.trim() || !payload.email.trim()) {
      return { ok: false, error: "Full Name, Aadhaar, PAN aur Email ID mandatory hain." };
    }

    const kycJson = { ...payload, status: "Verified", locked: true };
    const { error } = await sb
      .from("profiles")
      .update({
        kyc_status: "Verified",
        kyc_locked: true,
        kyc_data: kycJson,
      })
      .eq("user_id", uid);

    if (error) return { ok: false, error: error.message };
    await logAuditToDb(`KYC Verified & Locked for ${uid}`);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true };
  };

  const adminSetKycStatus = async (userId: string, status: KycDetails["status"], adminNote?: string) => {
    const sb = getSupabaseClient();
    const u = state.users[userId];
    if (!sb || !u) return;
    const nextLocked = status === "Verified" ? true : u.kyc.locked;
    await sb
      .from("profiles")
      .update({
        kyc_status: status,
        kyc_locked: nextLocked,
        kyc_data: { ...u.kyc, status, locked: nextLocked, adminNote },
      })
      .eq("user_id", userId);
    await logAuditToDb(`Admin set KYC of ${userId} to ${status}`);
    await refreshAllFromSupabase(authUser?.email);
  };

  const topupWallet: PlatformContextValue["topupWallet"] = async (inrAmount, rawCoupon) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const user = state.users[uid];
    if (!user || !sb) return { ok: false, error: "User not found" };
    if (user.kyc.status !== "Verified") {
      return { ok: false, error: "Pehle KYC verify karein—uske baad hi wallet topup allow hoga." };
    }
    if (!Number.isFinite(inrAmount) || inrAmount < 50) {
      return { ok: false, error: "Minimum topup ₹50 hai." };
    }

    let discountInr = 0;
    let appliedCode: string | undefined;

    if (rawCoupon && rawCoupon.trim()) {
      const code = rawCoupon.trim().toUpperCase();
      const coup = state.coupons.find((c) => c.code === code);
      if (!coup || !coup.active) return { ok: false, error: "Coupon code invalid ya inactive hai." };
      if (new Date(coup.validUntil) < new Date("2026-12-16")) {
        return { ok: false, error: "Coupon ki validity expire ho chuki hai." };
      }
      if (coup.usedCount >= coup.maxTotalUses) {
        return { ok: false, error: "Coupon ki total usage limit poori ho chuki hai." };
      }
      const userUsed = (state.walletLedger[uid] || []).filter((t) => t.couponUsed === code).length;
      if (userUsed >= coup.perUserLimit) {
        return { ok: false, error: `Aap is coupon (${code}) ko max ${coup.perUserLimit} baar hi use kar sakte hain.` };
      }
      if (inrAmount < coup.minTopupInr) {
        return { ok: false, error: `Is coupon ke liye minimum topup ₹${coup.minTopupInr} zaroori hai.` };
      }

      if (coup.discountType === "FLAT_INR") {
        discountInr = coup.discountValue;
      } else {
        const rawPct = Math.round((inrAmount * coup.discountValue) / 100);
        discountInr = coup.maxDiscountInr ? Math.min(rawPct, coup.maxDiscountInr) : rawPct;
      }
      discountInr = Math.min(discountInr, inrAmount - 10);
      appliedCode = code;
    }

    const finalInr = Math.max(10, inrAmount - discountInr);
    const bpCredited = inrAmount * 10;

    await sb
      .from("profiles")
      .update({ bp_balance: user.bpBalance + bpCredited })
      .eq("user_id", uid);

    await sb.from("wallet_ledger").insert({
      id: `TX-${uid}-${Date.now()}`,
      user_id: uid,
      tx_type: "Topup",
      amount_bp: bpCredited,
      inr_paid: finalInr,
      coupon_code: appliedCode ?? null,
      note: appliedCode ? `UPI Topup (${appliedCode} -₹${discountInr})` : "UPI Topup",
    });

    if (appliedCode) {
      const coup = state.coupons.find((c) => c.code === appliedCode);
      if (coup) {
        await sb.from("coupons").update({ used_count: coup.usedCount + 1 }).eq("code", appliedCode);
      }
    }

    await logAuditToDb(`${uid} topped up ₹${finalInr} (+${bpCredited} BP)`);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, finalInr, bpCredited };
  };

  const createCoupon = async (coupon: Omit<CouponRule, "usedCount">) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    const code = coupon.code.trim().toUpperCase();
    await sb.from("coupons").upsert({
      code,
      discount_type: coupon.discountType,
      discount_value: coupon.discountValue,
      max_discount_inr: coupon.maxDiscountInr ?? null,
      min_topup_inr: coupon.minTopupInr,
      valid_until: coupon.validUntil,
      max_total_uses: coupon.maxTotalUses,
      used_count: 0,
      per_user_limit: coupon.perUserLimit,
      active: coupon.active,
    });
    await logAuditToDb(`Coupon saved: ${code}`);
    await refreshAllFromSupabase(authUser?.email);
  };

  const joinCompetition: PlatformContextValue["joinCompetition"] = async (compId) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const user = state.users[uid];
    const comp = state.competitions.find((c) => c.id === compId);
    if (!user || !comp || !sb) return { ok: false, message: "Competition ya user nahi mila." };
    if (user.kyc.status !== "Verified") {
      return { ok: false, message: "Competition join karne se pehle KYC verify karna zaroori hai." };
    }
    if (comp.status !== "Open" && comp.status !== "Live") {
      return { ok: false, message: `Competition abhi '${comp.status}' state mein hai, entry band hai.` };
    }
    if (comp.joinedIds.includes(uid)) {
      return { ok: false, message: "Aap pehle se is competition mein enrolled hain." };
    }
    if (comp.entryType === "Paid" && user.bpBalance < comp.entryBp) {
      return { ok: false, message: `Insufficient BP balance. Zaroori: ${comp.entryBp} BP.` };
    }

    const isFull = comp.joinedIds.length >= comp.maxEntries;

    if (isFull) {
      const nextWait = comp.waitlistIds.includes(uid) ? comp.waitlistIds : [...comp.waitlistIds, uid];
      await sb.from("competitions").update({ waitlist_ids: nextWait }).eq("id", compId);
    } else {
      const deductBp = comp.entryType === "Paid" ? comp.entryBp : 0;
      if (deductBp > 0) {
        await sb.from("profiles").update({ bp_balance: user.bpBalance - deductBp }).eq("user_id", uid);
        await sb.from("wallet_ledger").insert({
          id: `TX-ENT-${uid}-${Date.now()}`,
          user_id: uid,
          tx_type: "Entry",
          amount_bp: -deductBp,
          note: `Entry: ${comp.title}`,
        });
      }
      await sb
        .from("competitions")
        .update({ joined_ids: [...comp.joinedIds, uid] })
        .eq("id", compId);
    }

    await logAuditToDb(isFull ? `${uid} waitlisted for ${compId}` : `${uid} joined ${compId}`);
    await refreshAllFromSupabase(authUser?.email);
    return {
      ok: true,
      message: isFull ? "Seats full hain—aapko Waitlist mein add kar diya gaya hai." : `Joined ${comp.title}.`,
    };
  };

  const transitionCompetitionStatus: PlatformContextValue["transitionCompetitionStatus"] = async (compId, nextStatus) => {
    const sb = getSupabaseClient();
    const comp = state.competitions.find((c) => c.id === compId);
    if (!comp || !sb) return { ok: false, message: "Competition not found." };

    if (nextStatus === "Cancelled" && comp.entryType === "Paid" && comp.entryBp > 0) {
      for (const participantId of comp.joinedIds) {
        const u = state.users[participantId];
        if (u) {
          const refundKey = `REFUND-${comp.id}-${participantId}`;
          const alreadyRefunded = (state.walletLedger[participantId] || []).some((t) => t.id === refundKey);
          if (!alreadyRefunded) {
            await sb
              .from("profiles")
              .update({ bp_balance: u.bpBalance + comp.entryBp })
              .eq("user_id", participantId);
            await sb.from("wallet_ledger").insert({
              id: refundKey,
              user_id: participantId,
              tx_type: "Refund",
              amount_bp: comp.entryBp,
              note: `Auto-Cancel Refund (${comp.title})`,
            });
          }
        }
      }
    }

    await sb.from("competitions").update({ status: nextStatus }).eq("id", compId);
    await logAuditToDb(`Competition ${compId} moved to ${nextStatus}`);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Status updated to ${nextStatus}.` };
  };

  const createCompetition = async (comp: Omit<CompetitionItem, "id" | "joinedIds" | "waitlistIds">) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    const newId = `COMP-${Date.now().toString().slice(-5)}`;
    await sb.from("competitions").insert({
      id: newId,
      title: comp.title,
      status: comp.status,
      entry_type: comp.entryType,
      entry_bp: comp.entryBp,
      required_pass: comp.requiredPass ?? null,
      prize_pool_bp: comp.prizePoolBp,
      max_entries: comp.maxEntries,
      min_entries: comp.minEntries,
      joined_ids: [],
      waitlist_ids: [],
      start_at: comp.startAt,
      end_at: comp.endAt,
      rules: comp.rules,
      tie_breaker_rule: comp.tieBreakerRule,
    });
    await logAuditToDb(`Created competition ${newId}`);
    await refreshAllFromSupabase(authUser?.email);
  };

  const triggerLossCheck = (lossPct: number, ruleLabel?: string) => {
    const uid = state.currentUserId;
    const user = state.users[uid];
    if (!user) return;
    if (lossPct >= user.drawdownAlertPct || ruleLabel) {
      setState((prev) => {
        const picked = pickNextLossPopup(prev.recentLossPopupIndices);
        return {
          ...prev,
          recentLossPopupIndices: [...prev.recentLossPopupIndices.slice(-29), picked.index],
          activeLossPopup: {
            message: picked.message,
            ruleBreached:
              ruleLabel ||
              (lossPct >= user.drawdownAlertPct
                ? `Drawdown Alert (${lossPct.toFixed(1)}% vs ${user.drawdownAlertPct}% limit)`
                : undefined),
          },
        };
      });
    }
  };

  const dismissLossPopup = () => setState((prev) => ({ ...prev, activeLossPopup: null }));

  const sendFriendRequest: PlatformContextValue["sendFriendRequest"] = (query) => {
    const q = query.trim().toLowerCase();
    const match = Object.values(state.users).find(
      (u) => u.userId.toLowerCase() === q || u.nickname.toLowerCase() === q
    );
    if (!match) return { ok: false, message: "Is ID ya Nickname se koi registered trader nahi mila." };
    if (match.userId === state.currentUserId) return { ok: false, message: "Khud ko add nahi kar sakte." };
    if (state.friends.includes(match.userId)) return { ok: false, message: "Pehle se friend list mein hai." };

    setState((prev) => ({
      ...prev,
      friends: [...prev.friends, match.userId],
    }));
    return { ok: true, message: `${match.userId} (${match.nickname}) friend list mein add ho gaya.` };
  };

  const acceptFriendRequest = (fromUserId: string) => {
    setState((prev) => ({
      ...prev,
      incomingRequests: prev.incomingRequests.filter((id) => id !== fromUserId),
      friends: prev.friends.includes(fromUserId) ? prev.friends : [...prev.friends, fromUserId],
    }));
  };

  const createPrivateBattle: PlatformContextValue["createPrivateBattle"] = async (
    title,
    maxPlayers,
    startingCapitalBp,
    invitedIds
  ) => {
    const sb = getSupabaseClient();
    const clampedMax = Math.max(2, Math.min(10, maxPlayers));
    const uid = state.currentUserId;
    const me = state.users[uid];
    if (!me || !sb) return { ok: false, message: "User not found." };

    const uniqueParticipants = Array.from(new Set([uid, ...invitedIds])).slice(0, clampedMax);
    const players: BattlePlayer[] = uniqueParticipants.map((id) => ({
      userId: id,
      nickname: state.users[id]?.nickname || id,
      pnlPct: 0,
      status: "Active",
    }));

    const roomId = `BAT-${Date.now().toString().slice(-5)}`;
    await sb.from("private_battles").insert({
      room_id: roomId,
      title: title.trim() || "Private Battle",
      max_players: clampedMax,
      starting_capital_bp: startingCapitalBp,
      duration_label: "Live",
      players,
    });

    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Battle Room ${roomId} ready hai.` };
  };

  const getRemainingUserMessages4h = (userId: string) => {
    if (!nowMs) return 10;
    const fourHoursMs = 4 * 60 * 60 * 1000;
    const cutoff = nowMs - fourHoursMs;
    const recent = (state.userMsgTimestamps[userId] || []).filter((ts) => ts > cutoff);
    return Math.max(0, 10 - recent.length);
  };

  const sendSupportMessage: PlatformContextValue["sendSupportMessage"] = async (threadUserId, asAdmin, text) => {
    const sb = getSupabaseClient();
    const clean = text.trim();
    if (!clean || !sb) return { ok: false, error: "Message khali nahi ho sakta." };

    const now = Date.now();
    const fourHoursMs = 4 * 60 * 60 * 1000;
    const cutoff = now - fourHoursMs;

    if (!asAdmin) {
      const recent = (state.userMsgTimestamps[threadUserId] || []).filter((ts) => ts > cutoff);
      if (recent.length >= 10) {
        return { ok: false, error: "4 ghante mein 10 messages ki limit poori ho chuki hai." };
      }
    }

    await sb.from("support_messages").insert({
      id: `MSG-${now}`,
      thread_user_id: threadUserId,
      sender_role: asAdmin ? "admin" : "user",
      sender_id: asAdmin ? ROOT_ADMIN_EMAIL : threadUserId,
      body: clean,
    });

    setNowMs(Date.now());
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true };
  };

  return (
    <PlatformContext.Provider
      value={{
        state,
        authUser,
        authLoading,
        isRootAdmin,
        rootAdminEmail: ROOT_ADMIN_EMAIL,
        supabaseConnected,
        sendRegisterOtp,
        verifyRegisterOtpAndCreateAccount,
        signInWithEmail,
        sendForgotPasswordOtp,
        verifyOtpAndResetPassword,
        signOutUser,
        refreshAllFromSupabase: () => refreshAllFromSupabase(authUser?.email),
        setMode,
        updateProfileDetails,
        toggleProfileLike,
        submitKyc,
        adminSetKycStatus,
        topupWallet,
        createCoupon,
        joinCompetition,
        transitionCompetitionStatus,
        createCompetition,
        triggerLossCheck,
        dismissLossPopup,
        sendFriendRequest,
        acceptFriendRequest,
        createPrivateBattle,
        sendSupportMessage,
        getRemainingUserMessages4h,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error("usePlatform must be used inside PlatformProvider");
  return ctx;
}
