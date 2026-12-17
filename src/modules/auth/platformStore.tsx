"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { createClient, SupabaseClient, User } from "@supabase/supabase-js";
import { pickNextLossPopup } from "@/data/lossPopups";
import { MARKET_SYMBOLS, calcPositionPnl, calcSwapAmount } from "@/data/marketFeed";

export type AppMode = "practice" | "competition" | "battle";
export type CompetitionStatus = "Draft" | "Open" | "Live" | "Freeze" | "Settled" | "Cancelled";
export type BattleRoomStatus = "Waiting" | "Live" | "Ended" | "Closed";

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

export interface BattleChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderNick: string;
  text: string;
  timestamp: string;
}

export interface PrivateBattleRoom {
  roomId: string;
  hostUserId: string;
  title: string;
  status: BattleRoomStatus;
  maxPlayers: number;
  extraBlocks: number;
  startingCapitalBp: number;
  durationHours: number;
  durationLabel: string;
  startedAt?: string;
  endsAt?: string;
  endedAt?: string;
  hostLastSeen: string;
  invitedIds: string[];
  players: BattlePlayer[];
  closedReason?: string;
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

export interface TradingAccountRecord {
  id: string;
  userId: string;
  accountType: "competition" | "battle";
  referenceId: string;
  title: string;
  startingBalance: number;
  balance: number;
  equity: number;
  dailyStartEquity: number;
  maxDailyDrawdownPct: number;
  maxTotalDrawdownPct: number;
  profitTargetPct: number;
  status: "Active" | "Breached" | "Settled";
  breachReason?: string;
}

export interface TradePositionRecord {
  id: string;
  accountId: string;
  userId: string;
  symbol: string;
  side: "BUY" | "SELL";
  lots: number;
  entryPrice: number;
  closePrice?: number;
  slPrice?: number | null;
  tpPrice?: number | null;
  swapCost: number;
  pnl: number;
  status: "OPEN" | "CLOSED";
  closeReason?: string;
  openedAt: string;
  closedAt?: string;
}

export interface CompetitionRankRow {
  id: string;
  competitionId: string;
  competitionTitle: string;
  userId: string;
  nickname: string;
  accountId: string;
  pnlPct: number;
  maxDdPct: number;
  rankPos: number;
  status: string;
}

export interface PlatformState {
  currentUserId: string;
  activeMode: AppMode;
  users: Record<string, TraderProfile>;
  friends: string[];
  incomingRequests: string[];
  outgoingRequests: string[];
  walletLedger: Record<string, WalletTx[]>;
  coupons: CouponRule[];
  userCouponUsage: Record<string, Record<string, number>>;
  competitions: CompetitionItem[];
  battles: PrivateBattleRoom[];
  battleChats: Record<string, BattleChatMessage[]>;
  tradingAccounts: TradingAccountRecord[];
  selectedTradingAccountId: string;
  positions: TradePositionRecord[];
  competitionRanks: CompetitionRankRow[];
  supportThreads: Record<string, SupportMessage[]>;
  userMsgTimestamps: Record<string, number[]>;
  recentLossPopupIndices: number[];
  activeLossPopup: { message: string; ruleBreached?: string } | null;
  adminAuditLogs: { id: string; action: string; timestamp: string }[];
}

const ROOT_ADMIN_EMAIL = "bharatpipsofficial@gmail.com";

export function calcRequiredCapitalForLots(lots: number, price: number): number {
  const safeLots = Math.max(0.01, Number(lots) || 0.01);
  const safePrice = Math.max(1, Number(price) || 1);
  const unitFactor = Math.min(0.1, Math.max(0.002, safePrice / 500000));
  return Number((safeLots * 100 * (safePrice * unitFactor)).toFixed(2));
}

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
    outgoingRequests: [],
    walletLedger: {},
    coupons: [],
    userCouponUsage: {},
    competitions: [],
    battles: [],
    battleChats: {},
    tradingAccounts: [],
    selectedTradingAccountId: "",
    positions: [],
    competitionRanks: [],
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
  selectTradingAccount: (accountId: string) => void;
  updateProfileDetails: (payload: ProfileUpdatePayload) => Promise<{ ok: boolean; error?: string }>;
  toggleProfileLike: (targetUserId: string) => Promise<{ ok: boolean; message?: string }>;
  submitKyc: (payload: Omit<KycDetails, "status" | "locked" | "adminNote">) => Promise<{ ok: boolean; error?: string }>;
  updateKycEditableDetails: (payload: {
    fullName: string;
    cityState: string;
    instagramId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  adminSetKycStatus: (userId: string, status: KycDetails["status"], adminNote?: string) => Promise<void>;
  topupWallet: (inrAmount: number, couponCode?: string) => Promise<{ ok: boolean; error?: string; finalInr?: number; bpCredited?: number }>;
  createCoupon: (coupon: Omit<CouponRule, "usedCount">) => Promise<void>;
  joinCompetition: (compId: string) => Promise<{ ok: boolean; message: string }>;
  transitionCompetitionStatus: (compId: string, nextStatus: CompetitionStatus) => Promise<{ ok: boolean; message: string }>;
  createCompetition: (comp: Omit<CompetitionItem, "id" | "joinedIds" | "waitlistIds">) => Promise<void>;
  placeMarketTrade: (input: {
    symbol: string;
    side: "BUY" | "SELL";
    lots: number;
    marketPrice: number;
    slPrice?: number | null;
    tpPrice?: number | null;
  }) => Promise<{ ok: boolean; message: string }>;
  syncLivePricesAndCheckBreach: (prices: Record<string, number>) => Promise<void>;
  closeTradePosition: (positionId: string, closePrice: number, reason?: string) => Promise<{ ok: boolean; message: string }>;
  updatePositionSlTp: (positionId: string, slPrice: number | null, tpPrice: number | null) => Promise<void>;
  triggerLossCheck: (lossPct: number, ruleLabel?: string) => void;
  dismissLossPopup: () => void;
  sendFriendRequest: (targetUserId: string) => Promise<{ ok: boolean; message: string }>;
  acceptFriendRequest: (fromUserId: string) => Promise<{ ok: boolean; message: string }>;
  rejectFriendRequest: (fromUserId: string) => Promise<{ ok: boolean; message: string }>;
  createPrivateBattle: (
    title: string,
    startingCapitalBp: number,
    durationHours: number,
    invitedIds: string[]
  ) => Promise<{ ok: boolean; message: string }>;
  expandBattleSlots: (roomId: string) => Promise<{ ok: boolean; message: string }>;
  inviteToBattleRoom: (roomId: string, targetUserId: string) => Promise<{ ok: boolean; message: string }>;
  acceptBattleInvite: (roomId: string) => Promise<{ ok: boolean; message: string }>;
  leaveBattleRoom: (roomId: string) => Promise<{ ok: boolean; message: string }>;
  startBattleRoom: (roomId: string) => Promise<{ ok: boolean; message: string }>;
  closeBattleRoom: (roomId: string) => Promise<{ ok: boolean; message: string }>;
  endBattleRoom: (roomId: string) => Promise<{ ok: boolean; message: string }>;
  sendBattleChatMessage: (roomId: string, text: string) => Promise<{ ok: boolean; error?: string }>;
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
      avatar_id: "logo-candles",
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

  const upsertBattleTradingAccount = async (
    sb: SupabaseClient,
    roomId: string,
    title: string,
    startingCapitalBp: number,
    playerUserId: string
  ) => {
    const accId = `ACC-${roomId}-${playerUserId}`;
    await sb.from("trading_accounts").upsert({
      id: accId,
      account_id: accId,
      user_id: playerUserId,
      account_type: "battle",
      reference_id: roomId,
      source_type: "battle",
      source_id: roomId,
      title,
      starting_balance: startingCapitalBp,
      balance: startingCapitalBp,
      equity: startingCapitalBp,
      daily_start_equity: startingCapitalBp,
      max_daily_drawdown_pct: 8,
      max_total_drawdown_pct: 15,
      max_daily_dd_pct: 8,
      max_total_dd_pct: 15,
      profit_target_pct: 15,
      status: "Active",
      breach_reason: null,
    });
    return accId;
  };

  const refreshAllFromSupabase = async (activeEmail?: string) => {
    const sb = getSupabaseClient();
    if (!sb) return;

    const [
      profRes,
      likesRes,
      frRes,
      ledgerRes,
      coupRes,
      compRes,
      batRes,
      bChatRes,
      accRes,
      posRes,
      rankRes,
      msgRes,
      audRes,
    ] = await Promise.all([
      sb.from("profiles").select("*").order("user_id", { ascending: true }),
      sb.from("profile_likes").select("target_user_id, liker_user_id, liked_at").order("liked_at", { ascending: false }),
      sb.from("friend_requests").select("*").order("created_at", { ascending: false }),
      sb.from("wallet_ledger").select("*").order("created_at", { ascending: false }),
      sb.from("coupons").select("*").order("created_at", { ascending: false }),
      sb.from("competitions").select("*").order("created_at", { ascending: false }),
      sb.from("private_battles").select("*").order("created_at", { ascending: false }),
      sb.from("battle_room_messages").select("*").order("created_at", { ascending: true }),
      sb.from("trading_accounts").select("*").order("created_at", { ascending: false }),
      sb.from("trade_positions").select("*").order("opened_at", { ascending: false }),
      sb.from("competition_ranks").select("*").order("rank_pos", { ascending: true }),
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
        avatarId: p.avatar_id || "logo-candles",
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

    const friendsSet = new Set<string>();
    const incomingSet = new Set<string>();
    const outgoingSet = new Set<string>();

    for (const rawFr of frRes.data || []) {
      const fr = rawFr as {
        requester_id: string;
        recipient_id: string;
        status: "PENDING" | "ACCEPTED" | "REJECTED";
      };
      if (!matchedCurrentId) continue;
      if (fr.status === "ACCEPTED") {
        if (fr.requester_id === matchedCurrentId) friendsSet.add(fr.recipient_id);
        if (fr.recipient_id === matchedCurrentId) friendsSet.add(fr.requester_id);
      } else if (fr.status === "PENDING") {
        if (fr.recipient_id === matchedCurrentId) incomingSet.add(fr.requester_id);
        if (fr.requester_id === matchedCurrentId) outgoingSet.add(fr.recipient_id);
      }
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
          maxLeverage: 1,
          maxDailyDrawdownPct: Number(r.maxDailyDrawdownPct || 5),
          maxTotalDrawdownPct: Number(r.maxTotalDrawdownPct || 10),
          minTradingDays: Number(r.minTradingDays || 1),
          profitTargetPct: Number(r.profitTargetPct || 10),
        },
        tieBreakerRule: c.tie_breaker_rule || "",
      };
    });

    const compTitleMap: Record<string, string> = {};
    for (const c of compsList) compTitleMap[c.id] = c.title;

    const nowTime = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const thirtyMinMs = 30 * 60 * 1000;

    const battlesList: PrivateBattleRoom[] = [];
    for (const b of batRes.data || []) {
      const st = (b.status as BattleRoomStatus) || "Waiting";
      const endedMs = b.ended_at ? new Date(b.ended_at).getTime() : null;
      if ((st === "Ended" || st === "Closed") && endedMs) {
        const endDateStr = new Date(endedMs).toDateString();
        const todayStr = new Date(nowTime).toDateString();
        if (endDateStr !== todayStr && nowTime - endedMs >= oneDayMs) {
          continue;
        }
      }

      const hostLastSeenMs = b.host_last_seen ? new Date(b.host_last_seen).getTime() : nowTime;
      const isHostOffline30m = st === "Waiting" && nowTime - hostLastSeenMs > thirtyMinMs;
      const endsMs = b.ends_at ? new Date(b.ends_at).getTime() : null;
      const isTimeUp = st === "Live" && endsMs !== null && nowTime >= endsMs;

      let effectiveStatus: BattleRoomStatus = st;
      let effectiveEndedAt: string | undefined = b.ended_at ?? undefined;
      let effectiveClosedReason: string | undefined = b.closed_reason ?? undefined;

      if (isHostOffline30m) {
        effectiveStatus = "Closed";
        effectiveEndedAt = b.ended_at || new Date(nowTime).toISOString();
        effectiveClosedReason = "Host offline for 30+ mins before start";
        await sb
          .from("private_battles")
          .update({
            status: "Closed",
            ended_at: effectiveEndedAt,
            closed_reason: effectiveClosedReason,
          })
          .eq("room_id", b.room_id);
      } else if (isTimeUp) {
        effectiveStatus = "Ended";
        effectiveEndedAt = b.ended_at || new Date(nowTime).toISOString();
        await sb
          .from("private_battles")
          .update({ status: "Ended", ended_at: effectiveEndedAt })
          .eq("room_id", b.room_id);
      }

      const extraBlocks = Number(b.extra_blocks || 0);
      const maxPlayers = 5 + extraBlocks * 5;
      const durHours = Number(b.duration_hours || 24);
      const players = (b.players || []) as BattlePlayer[];

      if (effectiveStatus === "Live" && matchedCurrentId && players.some((p) => p.userId === matchedCurrentId)) {
        await upsertBattleTradingAccount(
          sb,
          b.room_id,
          b.title || "Private Battle",
          Number(b.starting_capital_bp || 1000),
          matchedCurrentId
        );
      }

      battlesList.push({
        roomId: b.room_id,
        hostUserId: b.host_user_id || players[0]?.userId || matchedCurrentId,
        title: b.title,
        status: effectiveStatus,
        maxPlayers,
        extraBlocks,
        startingCapitalBp: Number(b.starting_capital_bp || 1000),
        durationHours: durHours,
        durationLabel: durHours >= 24 ? `${Math.round(durHours / 24)}d` : `${durHours}h`,
        startedAt: b.started_at ?? undefined,
        endsAt: b.ends_at ?? undefined,
        endedAt: effectiveEndedAt,
        hostLastSeen: b.host_last_seen || new Date(nowTime).toISOString(),
        invitedIds: b.invited_ids || [],
        players,
        closedReason: effectiveClosedReason,
      });
    }

    const activeBattleIds = new Set(battlesList.map((r) => r.roomId));
    const battleChatsMap: Record<string, BattleChatMessage[]> = {};
    for (const cm of bChatRes.data || []) {
      if (!activeBattleIds.has(cm.room_id)) continue;
      if (!battleChatsMap[cm.room_id]) battleChatsMap[cm.room_id] = [];
      battleChatsMap[cm.room_id].push({
        id: cm.id,
        roomId: cm.room_id,
        senderId: cm.sender_id,
        senderNick: cm.sender_nick,
        text: cm.body,
        timestamp: new Date(cm.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    }

    const accountsList: TradingAccountRecord[] = (accRes.data || []).map((a) => ({
      id: a.id || a.account_id,
      userId: a.user_id,
      accountType: (a.account_type || a.source_type || "competition") as "competition" | "battle",
      referenceId: a.reference_id || a.source_id || "",
      title: a.title || "Trading Account",
      startingBalance: Number(a.starting_balance || 10000),
      balance: Number(a.balance || 10000),
      equity: Number(a.equity || 10000),
      dailyStartEquity: Number(a.daily_start_equity || a.starting_balance || 10000),
      maxDailyDrawdownPct: Number(a.max_daily_drawdown_pct ?? a.max_daily_dd_pct ?? 5),
      maxTotalDrawdownPct: Number(a.max_total_drawdown_pct ?? a.max_total_dd_pct ?? 10),
      profitTargetPct: Number(a.profit_target_pct || 10),
      status: (a.status as TradingAccountRecord["status"]) || "Active",
      breachReason: a.breach_reason ?? undefined,
    }));

    const positionsList: TradePositionRecord[] = (posRes.data || []).map((p) => ({
      id: p.id,
      accountId: p.account_id,
      userId: p.user_id,
      symbol: p.symbol,
      side: p.side as "BUY" | "SELL",
      lots: Number(p.lots || 0.1),
      entryPrice: Number(p.entry_price || 0),
      closePrice: p.close_price !== null && p.close_price !== undefined ? Number(p.close_price) : undefined,
      slPrice: p.sl_price !== null && p.sl_price !== undefined ? Number(p.sl_price) : null,
      tpPrice: p.tp_price !== null && p.tp_price !== undefined ? Number(p.tp_price) : null,
      swapCost: Number(p.swap_cost || 0),
      pnl: Number(p.pnl || 0),
      status: (p.status as TradePositionRecord["status"]) || "OPEN",
      closeReason: p.close_reason ?? undefined,
      openedAt: new Date(p.opened_at).toLocaleString(),
      closedAt: p.closed_at ? new Date(p.closed_at).toLocaleString() : undefined,
    }));

    const ranksList: CompetitionRankRow[] = (rankRes.data || []).map((rk) => ({
      id: rk.id,
      competitionId: rk.competition_id,
      competitionTitle: compTitleMap[rk.competition_id] || rk.competition_id,
      userId: rk.user_id,
      nickname: usersMap[rk.user_id]?.nickname || rk.user_id,
      accountId: rk.account_id,
      pnlPct: Number(rk.pnl_pct || 0),
      maxDdPct: Number(rk.max_dd_pct || 0),
      rankPos: Number(rk.rank_pos || 1),
      status: rk.status || "Active",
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

    setState((prev) => {
      const uid = matchedCurrentId || prev.currentUserId;
      const myAccs = accountsList.filter((a) => a.userId === uid);
      const validSelected =
        myAccs.find((a) => a.id === prev.selectedTradingAccountId)?.id || myAccs[0]?.id || "";
      return {
        ...prev,
        currentUserId: uid,
        users: usersMap,
        friends: Array.from(friendsSet),
        incomingRequests: Array.from(incomingSet),
        outgoingRequests: Array.from(outgoingSet),
        walletLedger: ledgerMap,
        coupons: couponsList,
        competitions: compsList,
        battles: battlesList,
        battleChats: battleChatsMap,
        tradingAccounts: accountsList,
        selectedTradingAccountId: validSelected,
        positions: positionsList,
        competitionRanks: ranksList,
        supportThreads: threadsMap,
        userMsgTimestamps: msgTimestampsMap,
        adminAuditLogs: audits,
      };
    });
  };

  useEffect(() => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    if (!sb || !uid) return;
    const ping = async () => {
      await sb
        .from("private_battles")
        .update({ host_last_seen: new Date().toISOString() })
        .eq("host_user_id", uid)
        .eq("status", "Waiting");
    };
    ping();
    const t = setInterval(ping, 60000);
    return () => clearInterval(t);
  }, [state.currentUserId]);

  const recalculateCompetitionRanks = async (sb: SupabaseClient, competitionId: string) => {
    const { data: compAccounts } = await sb
      .from("trading_accounts")
      .select("*")
      .eq("account_type", "competition")
      .eq("reference_id", competitionId);

    if (!compAccounts) return;

    const scored = compAccounts
      .map((a) => {
        const startEq = Number(a.starting_balance || 10000);
        const eq = Number(a.equity || startEq);
        const pnlPct = startEq > 0 ? Number((((eq - startEq) / startEq) * 100).toFixed(2)) : 0;
        const ddPct = startEq > 0 ? Number(Math.max(0, ((startEq - eq) / startEq) * 100).toFixed(2)) : 0;
        return {
          accountId: (a.id || a.account_id) as string,
          userId: a.user_id as string,
          pnlPct,
          maxDdPct: ddPct,
          status: a.status as string,
        };
      })
      .sort((x, y) => (y.pnlPct !== x.pnlPct ? y.pnlPct - x.pnlPct : x.maxDdPct - y.maxDdPct));

    await sb.from("competition_ranks").delete().eq("competition_id", competitionId);

    for (let i = 0; i < scored.length; i++) {
      const s = scored[i];
      await sb.from("competition_ranks").insert({
        id: `RNK-${competitionId}-${s.userId}`,
        competition_id: competitionId,
        user_id: s.userId,
        account_id: s.accountId,
        pnl_pct: s.pnlPct,
        max_dd_pct: s.maxDdPct,
        rank_pos: i + 1,
        status: s.status,
      });
    }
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

    if (verifyRes.error) return { ok: false, error: verifyRes.error.message };
    const { error: pwErr } = await sb.auth.updateUser({ password });
    if (pwErr) return { ok: false, error: `Password set error: ${pwErr.message}` };

    const targetEmail = (verifyRes.data.user?.email || cleanEmail).toLowerCase();
    const prof = await ensureProfileForEmail(sb, targetEmail);
    if (prof.error || !prof.userId) return { ok: false, error: prof.error || "Account number error." };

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
      if (prof.error || !prof.userId) return { ok: false, error: prof.error || "Profile load error." };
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
    if (!cleanEmail) return { ok: false, error: "Email address zaroori hai." };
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
    if (!otpToken.trim()) return { ok: false, error: "OTP code daalein." };
    if (newPassword.length < 6) return { ok: false, error: "Password kam se kam 6 chars ka ho." };

    const { data: verifyData, error: verifyErr } = await sb.auth.verifyOtp({
      email: cleanEmail,
      token: otpToken.trim(),
      type: "email",
    });
    if (verifyErr) return { ok: false, error: verifyErr.message };

    const { error: passErr } = await sb.auth.updateUser({ password: newPassword });
    if (passErr) return { ok: false, error: passErr.message };

    const prof = await ensureProfileForEmail(sb, cleanEmail);
    if (prof.error || !prof.userId) return { ok: false, error: prof.error || "Profile sync error." };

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

  const setMode = (mode: AppMode) => setState((prev) => ({ ...prev, activeMode: mode }));

  const selectTradingAccount = (accountId: string) =>
    setState((prev) => ({ ...prev, selectedTradingAccountId: accountId }));

  const updateProfileDetails: PlatformContextValue["updateProfileDetails"] = async (payload) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const existing = state.users[uid];
    if (!sb || !existing) return { ok: false, error: "Profile ready nahi hai." };

    const cleanNick = payload.nickname.trim().slice(0, 24) || existing.nickname;
    const nextGoalPct = Math.max(0, Math.min(100, Math.round(Number(payload.goalProgressPct) || 0)));
    const nextDdAlert = Math.max(1, Math.min(50, Number(payload.drawdownAlertPct) || 5));

    const { error } = await sb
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
      .eq("user_id", uid);

    if (error) return { ok: false, error: `SQL Save Error: ${error.message}` };
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true };
  };

  const logAuditToDb = async (action: string) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.from("admin_audit_logs").insert({ id: `AUD-${Date.now()}`, action });
  };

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

    await sb.from("profiles").update({ likes: target.likes + 1 }).eq("user_id", targetUserId);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true };
  };

  const submitKyc: PlatformContextValue["submitKyc"] = async (payload) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const existing = state.users[uid];
    if (!existing || !sb) return { ok: false, error: "Database ready nahi hai." };
    if (existing.kyc.locked && existing.kyc.status === "Verified") {
      return { ok: false, error: "KYC already locked." };
    }
    const panClean = payload.panNumber.trim().toUpperCase();
    const aadhaarClean = payload.aadhaarNumber.replace(/\s+/g, "").trim();
    if (!payload.fullName.trim() || !aadhaarClean || !panClean || !payload.email.trim()) {
      return { ok: false, error: "Full Name, Aadhaar, PAN aur Email zaroori hain." };
    }
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panClean)) {
      return { ok: false, error: "Invalid PAN format." };
    }
    if (!/^[2-9][0-9]{11}$/.test(aadhaarClean)) {
      return { ok: false, error: "Invalid Aadhaar number." };
    }

    const kycJson = {
      ...payload,
      aadhaarNumber: aadhaarClean,
      panNumber: panClean,
      status: "Verified",
      locked: true,
    };
    const { error } = await sb
      .from("profiles")
      .update({ kyc_status: "Verified", kyc_locked: true, kyc_data: kycJson })
      .eq("user_id", uid);
    if (error) return { ok: false, error: error.message };

    await logAuditToDb(`KYC Verified & Locked for ${uid}`);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true };
  };

  const updateKycEditableDetails: PlatformContextValue["updateKycEditableDetails"] = async (payload) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const existing = state.users[uid];
    if (!existing || !sb) return { ok: false, error: "Database ready nahi hai." };
    if (!payload.fullName.trim()) return { ok: false, error: "Full Name zaroori hai." };

    const nextKyc = {
      ...existing.kyc,
      fullName: payload.fullName.trim(),
      cityState: payload.cityState.trim(),
      instagramId: (payload.instagramId || "").trim(),
    };

    const { error } = await sb
      .from("profiles")
      .update({ kyc_data: nextKyc })
      .eq("user_id", uid);
    if (error) return { ok: false, error: error.message };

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
      return { ok: false, error: "KYC verification zaroori hai." };
    }
    if (!Number.isFinite(inrAmount) || inrAmount < 50) {
      return { ok: false, error: "Minimum topup ₹50 hai." };
    }

    let discountInr = 0;
    let appliedCode: string | undefined;

    if (rawCoupon && rawCoupon.trim()) {
      const code = rawCoupon.trim().toUpperCase();
      const coup = state.coupons.find((c) => c.code === code);
      if (!coup || !coup.active) return { ok: false, error: "Invalid coupon." };
      if (new Date(coup.validUntil) < new Date("2026-12-16")) {
        return { ok: false, error: "Coupon expired." };
      }
      if (coup.usedCount >= coup.maxTotalUses) {
        return { ok: false, error: "Coupon limit reached." };
      }
      const userUsed = (state.walletLedger[uid] || []).filter((t) => t.couponUsed === code).length;
      if (userUsed >= coup.perUserLimit) {
        return { ok: false, error: "Per-user coupon limit reached." };
      }
      if (inrAmount < coup.minTopupInr) {
        return { ok: false, error: `Min topup ₹${coup.minTopupInr}.` };
      }

      discountInr =
        coup.discountType === "FLAT_INR"
          ? coup.discountValue
          : Math.round((inrAmount * coup.discountValue) / 100);
      discountInr = Math.min(discountInr, inrAmount - 10);
      appliedCode = code;
    }

    const finalInr = Math.max(10, inrAmount - discountInr);
    const bpCredited = inrAmount * 10;

    await sb.from("profiles").update({ bp_balance: user.bpBalance + bpCredited }).eq("user_id", uid);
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
    if (!user || !comp || !sb) return { ok: false, message: "Competition not found." };
    if (user.kyc.status !== "Verified") {
      return { ok: false, message: "KYC verified hona zaroori hai." };
    }
    if (comp.status !== "Open" && comp.status !== "Live") {
      return { ok: false, message: `Competition is ${comp.status}.` };
    }
    if (comp.joinedIds.includes(uid)) {
      return { ok: false, message: "Already joined." };
    }

    const requiredFeeBp = comp.entryType === "Paid" ? Math.max(100, comp.entryBp) : 100;
    if (user.bpBalance < requiredFeeBp) {
      return { ok: false, message: `Insufficient BP (${requiredFeeBp} BP required).` };
    }

    if (comp.joinedIds.length >= comp.maxEntries) {
      const nextWait = comp.waitlistIds.includes(uid) ? comp.waitlistIds : [...comp.waitlistIds, uid];
      await sb.from("competitions").update({ waitlist_ids: nextWait }).eq("id", compId);
      await refreshAllFromSupabase(authUser?.email);
      return { ok: true, message: "Waitlisted." };
    }

    await sb.from("profiles").update({ bp_balance: user.bpBalance - requiredFeeBp }).eq("user_id", uid);
    await sb.from("wallet_ledger").insert({
      id: `TX-ENT-${uid}-${Date.now()}`,
      user_id: uid,
      tx_type: "Entry",
      amount_bp: -requiredFeeBp,
      note: `Entry: ${comp.title}`,
    });

    await sb
      .from("competitions")
      .update({ joined_ids: [...comp.joinedIds, uid] })
      .eq("id", compId);

    const startCap = 10000;
    const accId = `ACC-${compId}-${uid}`;
    await sb.from("trading_accounts").upsert({
      id: accId,
      account_id: accId,
      user_id: uid,
      account_type: "competition",
      reference_id: compId,
      source_type: "competition",
      source_id: compId,
      title: comp.title,
      starting_balance: startCap,
      balance: startCap,
      equity: startCap,
      daily_start_equity: startCap,
      max_daily_drawdown_pct: comp.rules.maxDailyDrawdownPct,
      max_total_drawdown_pct: comp.rules.maxTotalDrawdownPct,
      max_daily_dd_pct: comp.rules.maxDailyDrawdownPct,
      max_total_dd_pct: comp.rules.maxTotalDrawdownPct,
      profit_target_pct: comp.rules.profitTargetPct,
      status: "Active",
      breach_reason: null,
    });

    await recalculateCompetitionRanks(sb, compId);
    await logAuditToDb(`${uid} joined ${compId} -> Account ${accId}`);
    await refreshAllFromSupabase(authUser?.email);
    setState((prev) => ({ ...prev, selectedTradingAccountId: accId }));
    return { ok: true, message: `Account ${accId} issued for ${comp.title}.` };
  };

  const transitionCompetitionStatus: PlatformContextValue["transitionCompetitionStatus"] = async (compId, nextStatus) => {
    const sb = getSupabaseClient();
    const comp = state.competitions.find((c) => c.id === compId);
    if (!comp || !sb) return { ok: false, message: "Competition not found." };

    await sb.from("competitions").update({ status: nextStatus }).eq("id", compId);
    await logAuditToDb(`Competition ${compId} -> ${nextStatus}`);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Status: ${nextStatus}` };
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
      entry_bp: Math.max(100, comp.entryBp),
      required_pass: comp.requiredPass ?? null,
      prize_pool_bp: comp.prizePoolBp,
      max_entries: comp.maxEntries,
      min_entries: comp.minEntries,
      joined_ids: [],
      waitlist_ids: [],
      start_at: comp.startAt,
      end_at: comp.endAt,
      rules: { ...comp.rules, maxLeverage: 1 },
      tie_breaker_rule: comp.tieBreakerRule,
    });
    await logAuditToDb(`Created ${newId}`);
    await refreshAllFromSupabase(authUser?.email);
  };

  const placeMarketTrade: PlatformContextValue["placeMarketTrade"] = async ({
    symbol,
    side,
    lots,
    marketPrice,
    slPrice,
    tpPrice,
  }) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const acc = state.tradingAccounts.find((a) => a.id === state.selectedTradingAccountId && a.userId === uid);
    if (!sb || !uid) return { ok: false, message: "Database ready nahi hai." };
    if (!acc) {
      return { ok: false, message: "Trade ke liye Competition ya Battle account select karein." };
    }
    if (acc.status === "Breached") {
      return { ok: false, message: `Account breached: ${acc.breachReason || "Rule violated"}.` };
    }
    if (!Number.isFinite(lots) || lots <= 0) {
      return { ok: false, message: "Valid lot size enter karein." };
    }

    const spec = MARKET_SYMBOLS.find((m) => m.symbol === symbol) || MARKET_SYMBOLS[0];
    const swapCost = calcSwapAmount(side, lots, 1, spec);
    const posId = `POS-${Date.now()}`;

    const { error } = await sb.from("trade_positions").insert({
      id: posId,
      account_id: acc.id,
      user_id: uid,
      symbol: spec.symbol,
      side,
      lots,
      entry_price: marketPrice,
      sl_price: slPrice ?? null,
      tp_price: tpPrice ?? null,
      swap_cost: swapCost,
      pnl: swapCost,
      status: "OPEN",
    });

    if (error) return { ok: false, message: error.message };
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `${side} ${lots} lot ${spec.symbol} @ ${marketPrice}` };
  };

  const closeTradePosition: PlatformContextValue["closeTradePosition"] = async (
    positionId,
    closePrice,
    reason = "Manual Close"
  ) => {
    const sb = getSupabaseClient();
    const pos = state.positions.find((p) => p.id === positionId);
    if (!sb || !pos || pos.status === "CLOSED") return { ok: false, message: "Position not open." };

    const acc = state.tradingAccounts.find(
      (a) => a.id === pos.accountId || (a as { account_id?: string }).account_id === pos.accountId
    );
    const spec = MARKET_SYMBOLS.find((m) => m.symbol === pos.symbol) || MARKET_SYMBOLS[0];
    const finalPnl = calcPositionPnl(pos.side, pos.lots, pos.entryPrice, closePrice, spec.contractSize, pos.swapCost);

    await sb
      .from("trade_positions")
      .update({
        status: "CLOSED",
        close_price: closePrice,
        pnl: finalPnl,
        close_reason: reason,
        closed_at: new Date().toISOString(),
      })
      .eq("id", positionId);

    if (acc) {
      const nextBal = Number((acc.balance + finalPnl).toFixed(2));
      const dailyDdPct =
        acc.dailyStartEquity > 0 ? ((acc.dailyStartEquity - nextBal) / acc.dailyStartEquity) * 100 : 0;
      const totalDdPct =
        acc.startingBalance > 0 ? ((acc.startingBalance - nextBal) / acc.startingBalance) * 100 : 0;

      let nextStatus: TradingAccountRecord["status"] = acc.status;
      let breachReason: string | null = acc.breachReason || null;

      if (dailyDdPct >= acc.maxDailyDrawdownPct) {
        nextStatus = "Breached";
        breachReason = `Daily Drawdown breached (${dailyDdPct.toFixed(2)}% >= ${acc.maxDailyDrawdownPct}%)`;
      } else if (totalDdPct >= acc.maxTotalDrawdownPct) {
        nextStatus = "Breached";
        breachReason = `Total Drawdown breached (${totalDdPct.toFixed(2)}% >= ${acc.maxTotalDrawdownPct}%)`;
      }

      await sb
        .from("trading_accounts")
        .update({
          balance: nextBal,
          equity: nextBal,
          status: nextStatus,
          breach_reason: breachReason,
        })
        .eq("account_id", acc.id);

      await sb
        .from("trading_accounts")
        .update({
          balance: nextBal,
          equity: nextBal,
          status: nextStatus,
          breach_reason: breachReason,
        })
        .eq("id", acc.id);

      setState((prev) => ({
        ...prev,
        tradingAccounts: prev.tradingAccounts.map((item) =>
          item.id === acc.id
            ? {
                ...item,
                balance: nextBal,
                equity: nextBal,
                status: nextStatus,
                breachReason: breachReason ?? undefined,
              }
            : item
        ),
      }));

      if (acc.accountType === "competition") {
        await recalculateCompetitionRanks(sb, acc.referenceId);
      } else if (acc.accountType === "battle") {
        const room = state.battles.find((b) => b.roomId === acc.referenceId);
        if (room) {
          const pnlPct =
            acc.startingBalance > 0 ? Number((((nextBal - acc.startingBalance) / acc.startingBalance) * 100).toFixed(2)) : 0;
          const updatedPlayers = room.players.map((pl) =>
            pl.userId === pos.userId
              ? { ...pl, pnlPct, status: nextStatus === "Breached" ? ("Breached" as const) : ("Active" as const) }
              : pl
          );
          await sb.from("private_battles").update({ players: updatedPlayers }).eq("room_id", room.roomId);
        }
      }
    }

    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Closed (${finalPnl >= 0 ? "+" : ""}${finalPnl})` };
  };

  const updatePositionSlTp = async (positionId: string, slPrice: number | null, tpPrice: number | null) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb
      .from("trade_positions")
      .update({ sl_price: slPrice, tp_price: tpPrice })
      .eq("id", positionId);
    await refreshAllFromSupabase(authUser?.email);
  };

  const syncLivePricesAndCheckBreach = async (prices: Record<string, number>) => {
    const sb = getSupabaseClient();
    if (!sb) return;

    for (const acc of state.tradingAccounts) {
      if (acc.status !== "Active") continue;
      const openPos = state.positions.filter((p) => p.accountId === acc.id && p.status === "OPEN");
      let floatingPnl = 0;

      for (const p of openPos) {
        const spec = MARKET_SYMBOLS.find((m) => m.symbol === p.symbol) || MARKET_SYMBOLS[0];
        const curPrice = prices[p.symbol] ?? p.entryPrice;

        if (p.slPrice !== null && p.slPrice !== undefined) {
          const hitSl = p.side === "BUY" ? curPrice <= p.slPrice : curPrice >= p.slPrice;
          if (hitSl) {
            await closeTradePosition(p.id, p.slPrice, "Stop Loss Hit");
            continue;
          }
        }
        if (p.tpPrice !== null && p.tpPrice !== undefined) {
          const hitTp = p.side === "BUY" ? curPrice >= p.tpPrice : curPrice <= p.tpPrice;
          if (hitTp) {
            await closeTradePosition(p.id, p.tpPrice, "Take Profit Hit");
            continue;
          }
        }

        const pnl = calcPositionPnl(p.side, p.lots, p.entryPrice, curPrice, spec.contractSize, p.swapCost);
        floatingPnl += pnl;
        if (Math.abs(pnl - p.pnl) >= 0.05) {
          await sb.from("trade_positions").update({ pnl }).eq("id", p.id);
        }
      }

      const liveEq = Number((acc.balance + floatingPnl).toFixed(2));
      const dailyDdPct =
        acc.dailyStartEquity > 0 ? ((acc.dailyStartEquity - liveEq) / acc.dailyStartEquity) * 100 : 0;
      const totalDdPct =
        acc.startingBalance > 0 ? ((acc.startingBalance - liveEq) / acc.startingBalance) * 100 : 0;

      let nextStatus: TradingAccountRecord["status"] = acc.status;
      let breachReason: string | null = acc.breachReason || null;

      if (dailyDdPct >= acc.maxDailyDrawdownPct) {
        nextStatus = "Breached";
        breachReason = `Daily Drawdown breached (${dailyDdPct.toFixed(2)}% >= ${acc.maxDailyDrawdownPct}%)`;
      } else if (totalDdPct >= acc.maxTotalDrawdownPct) {
        nextStatus = "Breached";
        breachReason = `Total Drawdown breached (${totalDdPct.toFixed(2)}% >= ${acc.maxTotalDrawdownPct}%)`;
      }

      if (Math.abs(liveEq - acc.equity) >= 0.05 || nextStatus !== acc.status) {
        await sb
          .from("trading_accounts")
          .update({ equity: liveEq, status: nextStatus, breach_reason: breachReason })
          .eq("account_id", acc.id);
        if (acc.accountType === "competition") {
          await recalculateCompetitionRanks(sb, acc.referenceId);
        } else if (acc.accountType === "battle") {
          const room = state.battles.find((b) => b.roomId === acc.referenceId);
          if (room) {
            const pnlPct =
              acc.startingBalance > 0
                ? Number((((liveEq - acc.startingBalance) / acc.startingBalance) * 100).toFixed(2))
                : 0;
            const updatedPlayers = room.players.map((pl) =>
              pl.userId === acc.userId
                ? { ...pl, pnlPct, status: nextStatus === "Breached" ? ("Breached" as const) : ("Active" as const) }
                : pl
            );
            await sb.from("private_battles").update({ players: updatedPlayers }).eq("room_id", room.roomId);
          }
        }
      }
    }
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

  const sendFriendRequest: PlatformContextValue["sendFriendRequest"] = async (targetUserId) => {
    const sb = getSupabaseClient();
    const myId = state.currentUserId;
    const cleanTarget = targetUserId.trim().toUpperCase();
    if (!sb || !myId) return { ok: false, message: "Database ready nahi hai." };
    if (!state.users[cleanTarget]) return { ok: false, message: "Player ID not found." };
    if (cleanTarget === myId) return { ok: false, message: "Cannot send request to yourself." };
    if (state.friends.includes(cleanTarget)) return { ok: false, message: "Already friends." };
    if (state.outgoingRequests.includes(cleanTarget)) return { ok: false, message: "Request already sent." };
    if (state.incomingRequests.includes(cleanTarget)) {
      return acceptFriendRequest(cleanTarget);
    }

    const { error } = await sb.from("friend_requests").insert({
      id: `FR-${myId}-${cleanTarget}-${Date.now()}`,
      requester_id: myId,
      recipient_id: cleanTarget,
      status: "PENDING",
    });
    if (error) return { ok: false, message: error.message };

    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Friend request sent to #${cleanTarget}.` };
  };

  const acceptFriendRequest: PlatformContextValue["acceptFriendRequest"] = async (fromUserId) => {
    const sb = getSupabaseClient();
    const myId = state.currentUserId;
    if (!sb || !myId) return { ok: false, message: "Database ready nahi hai." };

    const { error } = await sb
      .from("friend_requests")
      .update({ status: "ACCEPTED", updated_at: new Date().toISOString() })
      .eq("requester_id", fromUserId)
      .eq("recipient_id", myId)
      .eq("status", "PENDING");

    if (error) return { ok: false, message: error.message };
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Accepted friend request from #${fromUserId}.` };
  };

  const rejectFriendRequest: PlatformContextValue["rejectFriendRequest"] = async (fromUserId) => {
    const sb = getSupabaseClient();
    const myId = state.currentUserId;
    if (!sb || !myId) return { ok: false, message: "Database ready nahi hai." };

    const { error } = await sb
      .from("friend_requests")
      .update({ status: "REJECTED", updated_at: new Date().toISOString() })
      .eq("requester_id", fromUserId)
      .eq("recipient_id", myId)
      .eq("status", "PENDING");

    if (error) return { ok: false, message: error.message };
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Request from #${fromUserId} declined.` };
  };

  const countActiveBattlesForUser = (userId: string) =>
    state.battles.filter(
      (b) => (b.status === "Waiting" || b.status === "Live") && b.players.some((p) => p.userId === userId)
    ).length;

  const createPrivateBattle: PlatformContextValue["createPrivateBattle"] = async (
    title,
    startingCapitalBp,
    durationHours,
    invitedIds
  ) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const me = state.users[uid];
    if (!me || !sb) return { ok: false, message: "User not found." };

    if (countActiveBattlesForUser(uid) >= 2) {
      return { ok: false, message: "Ek saath 2 se zyada battle join nahi kar sakte. Pehle ek complete ya leave karein." };
    }

    const clampedHours = Math.max(1, Math.min(168, Math.round(Number(durationHours) || 24)));
    const roomFeeBp = 100;
    if (me.bpBalance < roomFeeBp) {
      return { ok: false, message: "Room banane ke liye kam se kam 100 BP zaroori hai." };
    }

    await sb.from("profiles").update({ bp_balance: me.bpBalance - roomFeeBp }).eq("user_id", uid);
    await sb.from("wallet_ledger").insert({
      id: `TX-BCR-${uid}-${Date.now()}`,
      user_id: uid,
      tx_type: "Entry",
      amount_bp: -roomFeeBp,
      note: `Battle Room Create (5 slots)`,
    });

    const roomId = `BAT-${Date.now().toString().slice(-5)}`;
    const battleTitle = title.trim() || "Private Battle";
    const cap = Math.max(100, Number(startingCapitalBp) || 1000);
    const validInvites = Array.from(new Set(invitedIds)).filter((id) => id && id !== uid).slice(0, 4);

    const hostPlayer: BattlePlayer[] = [
      {
        userId: uid,
        nickname: me.nickname,
        pnlPct: 0,
        status: "Active",
      },
    ];

    const nowIso = new Date().toISOString();
    await sb.from("private_battles").insert({
      room_id: roomId,
      host_user_id: uid,
      title: battleTitle,
      status: "Waiting",
      max_players: 5,
      extra_blocks: 0,
      starting_capital_bp: cap,
      duration_hours: clampedHours,
      duration_label: clampedHours >= 24 ? `${Math.round(clampedHours / 24)}d` : `${clampedHours}h`,
      host_last_seen: nowIso,
      invited_ids: validInvites,
      players: hostPlayer,
    });

    const accId = await upsertBattleTradingAccount(sb, roomId, battleTitle, cap, uid);
    await refreshAllFromSupabase(authUser?.email);
    setState((prev) => ({ ...prev, selectedTradingAccountId: accId }));
    return { ok: true, message: `Room ${roomId} created.` };
  };

  const expandBattleSlots: PlatformContextValue["expandBattleSlots"] = async (roomId) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const me = state.users[uid];
    const room = state.battles.find((b) => b.roomId === roomId);
    if (!sb || !me || !room) return { ok: false, message: "Room not found." };
    if (room.hostUserId !== uid) return { ok: false, message: "Sirf room host slots badha sakta hai." };
    if (room.status !== "Waiting") return { ok: false, message: "Battle start hone ke baad slots change nahi honge." };
    if (me.bpBalance < 100) return { ok: false, message: "+5 slots ke liye 100 BP zaroori hai." };

    const nextBlocks = room.extraBlocks + 1;
    const nextMax = 5 + nextBlocks * 5;

    await sb.from("profiles").update({ bp_balance: me.bpBalance - 100 }).eq("user_id", uid);
    await sb.from("wallet_ledger").insert({
      id: `TX-BEX-${uid}-${Date.now()}`,
      user_id: uid,
      tx_type: "Entry",
      amount_bp: -100,
      note: `Battle +5 Slots (${room.roomId})`,
    });
    await sb
      .from("private_battles")
      .update({ extra_blocks: nextBlocks, max_players: nextMax })
      .eq("room_id", roomId);

    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `+5 slots added. Total capacity: ${nextMax} players.` };
  };

  const inviteToBattleRoom: PlatformContextValue["inviteToBattleRoom"] = async (roomId, targetUserId) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const cleanTarget = targetUserId.trim().toUpperCase();
    const room = state.battles.find((b) => b.roomId === roomId);
    if (!sb || !uid || !room) return { ok: false, message: "Room not found." };
    if (room.hostUserId !== uid) return { ok: false, message: "Sirf host invite bhej sakta hai." };
    if (room.status !== "Waiting") return { ok: false, message: "Battle start hone ke baad koi add/invite nahi ho sakta." };
    if (!state.users[cleanTarget]) return { ok: false, message: "Player ID not found." };
    if (room.players.some((p) => p.userId === cleanTarget)) return { ok: false, message: "Player already in room." };
    if (room.invitedIds.includes(cleanTarget)) return { ok: false, message: "Already invited." };
    if (room.players.length >= room.maxPlayers) {
      return { ok: false, message: `Room full (${room.maxPlayers} max).` };
    }

    const nextInvites = [...room.invitedIds, cleanTarget];
    await sb.from("private_battles").update({ invited_ids: nextInvites }).eq("room_id", roomId);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Invite sent to #${cleanTarget}.` };
  };

  const acceptBattleInvite: PlatformContextValue["acceptBattleInvite"] = async (roomId) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const me = state.users[uid];
    const room = state.battles.find((b) => b.roomId === roomId);
    if (!sb || !uid || !me || !room) return { ok: false, message: "Room not found." };
    if (room.status !== "Waiting") return { ok: false, message: "Battle already started or closed." };
    if (countActiveBattlesForUser(uid) >= 2) {
      return { ok: false, message: "Ek saath 2 se zyada battle join nahi kar sakte. Pehle ek complete ya leave karein." };
    }
    if (!room.invitedIds.includes(uid)) return { ok: false, message: "Active invite nahi mila." };
    if (room.players.length >= room.maxPlayers) return { ok: false, message: "Room seats full hain." };

    const nextPlayers: BattlePlayer[] = [
      ...room.players,
      { userId: uid, nickname: me.nickname, pnlPct: 0, status: "Active" },
    ];
    const nextInvites = room.invitedIds.filter((id) => id !== uid);

    await sb
      .from("private_battles")
      .update({ players: nextPlayers, invited_ids: nextInvites })
      .eq("room_id", roomId);

    const accId = await upsertBattleTradingAccount(sb, roomId, room.title, room.startingCapitalBp, uid);
    await refreshAllFromSupabase(authUser?.email);
    setState((prev) => ({ ...prev, selectedTradingAccountId: accId }));
    return { ok: true, message: `Joined ${room.title}.` };
  };

  const leaveBattleRoom: PlatformContextValue["leaveBattleRoom"] = async (roomId) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const room = state.battles.find((b) => b.roomId === roomId);
    if (!sb || !uid || !room) return { ok: false, message: "Room not found." };
    if (room.status !== "Waiting" && room.status !== "Live") {
      return { ok: false, message: "Battle already ended." };
    }

    if (room.hostUserId === uid) {
      await sb
        .from("private_battles")
        .update({
          status: room.status === "Live" ? "Ended" : "Closed",
          ended_at: new Date().toISOString(),
          closed_reason: "Host left room",
        })
        .eq("room_id", roomId);
      await refreshAllFromSupabase(authUser?.email);
      return { ok: true, message: "Host left; room closed." };
    }

    const nextPlayers = room.players.filter((p) => p.userId !== uid);
    await sb.from("private_battles").update({ players: nextPlayers }).eq("room_id", roomId);
    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Left ${room.title}.` };
  };

  const startBattleRoom: PlatformContextValue["startBattleRoom"] = async (roomId) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const room = state.battles.find((b) => b.roomId === roomId);
    if (!sb || !uid || !room) return { ok: false, message: "Room not found." };
    if (room.hostUserId !== uid) return { ok: false, message: "Sirf host battle start kar sakta hai." };
    if (room.status !== "Waiting") return { ok: false, message: "Battle already started/ended." };

    const startNow = new Date();
    const endFuture = new Date(startNow.getTime() + room.durationHours * 60 * 60 * 1000);

    // Issue battle trading account for every player currently in the battle room
    let myIssuedAccountId = "";
    for (const pl of room.players) {
      const issuedId = await upsertBattleTradingAccount(
        sb,
        room.roomId,
        room.title,
        room.startingCapitalBp,
        pl.userId
      );
      if (pl.userId === uid) {
        myIssuedAccountId = issuedId;
      }
    }

    await sb
      .from("private_battles")
      .update({
        status: "Live",
        started_at: startNow.toISOString(),
        ends_at: endFuture.toISOString(),
        invited_ids: [],
      })
      .eq("room_id", roomId);

    await refreshAllFromSupabase(authUser?.email);
    if (myIssuedAccountId) {
      setState((prev) => ({ ...prev, selectedTradingAccountId: myIssuedAccountId }));
    }
    return { ok: true, message: `Battle started simultaneously for ${room.durationLabel}.` };
  };

  const closeBattleRoom: PlatformContextValue["closeBattleRoom"] = async (roomId) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const room = state.battles.find((b) => b.roomId === roomId);
    if (!sb || !uid || !room) return { ok: false, message: "Room not found." };
    const isRoomHost = room.hostUserId === uid || (room.players || [])[0]?.userId === uid;
    if (!isRoomHost) return { ok: false, message: "Sirf host room close kar sakta hai." };
    if (room.status !== "Waiting") return { ok: false, message: "Sirf start se pehle waiting room close ho sakta hai." };

    const { error } = await sb
      .from("private_battles")
      .update({
        status: "Closed",
        ended_at: new Date().toISOString(),
        closed_reason: "Closed by host before start",
      })
      .eq("room_id", roomId);

    if (error) {
      return { ok: false, message: `Close failed: ${error.message}` };
    }

    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: `Room ${roomId} closed.` };
  };

  const endBattleRoom: PlatformContextValue["endBattleRoom"] = async (roomId) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const room = state.battles.find((b) => b.roomId === roomId);
    if (!sb || !uid || !room) return { ok: false, message: "Room not found." };
    if (room.hostUserId !== uid) return { ok: false, message: "Sirf host battle end kar sakta hai." };

    await sb
      .from("private_battles")
      .update({
        status: "Ended",
        ended_at: new Date().toISOString(),
      })
      .eq("room_id", roomId);

    await refreshAllFromSupabase(authUser?.email);
    return { ok: true, message: "Battle ended. Final result published." };
  };

  const sendBattleChatMessage: PlatformContextValue["sendBattleChatMessage"] = async (roomId, text) => {
    const sb = getSupabaseClient();
    const uid = state.currentUserId;
    const me = state.users[uid];
    const room = state.battles.find((b) => b.roomId === roomId);
    const clean = text.trim();
    if (!sb || !uid || !me || !room) return { ok: false, error: "Room not found." };
    if (!clean) return { ok: false, error: "Empty message." };
    if (room.status === "Ended" || room.status === "Closed") {
      return { ok: false, error: "Battle khatam hone ke baad chat band hai." };
    }

    await sb.from("battle_room_messages").insert({
      id: `BMSG-${Date.now()}`,
      room_id: roomId,
      sender_id: uid,
      sender_nick: me.nickname,
      body: clean,
    });

    await refreshAllFromSupabase(authUser?.email);
    return { ok: true };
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
    if (!clean || !sb) return { ok: false, error: "Empty message." };

    const now = Date.now();
    const fourHoursMs = 4 * 60 * 60 * 1000;
    const cutoff = now - fourHoursMs;

    if (!asAdmin) {
      const recent = (state.userMsgTimestamps[threadUserId] || []).filter((ts) => ts > cutoff);
      if (recent.length >= 10) return { ok: false, error: "Limit: 10 messages / 4h." };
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
        selectTradingAccount,
        updateProfileDetails,
        toggleProfileLike,
        submitKyc,
        updateKycEditableDetails,
        adminSetKycStatus,
        topupWallet,
        createCoupon,
        joinCompetition,
        transitionCompetitionStatus,
        createCompetition,
        placeMarketTrade,
        syncLivePricesAndCheckBreach,
        closeTradePosition,
        updatePositionSlTp,
        triggerLossCheck,
        dismissLossPopup,
        sendFriendRequest,
        acceptFriendRequest,
        rejectFriendRequest,
        createPrivateBattle,
        expandBattleSlots,
        inviteToBattleRoom,
        acceptBattleInvite,
        leaveBattleRoom,
        startBattleRoom,
        closeBattleRoom,
        endBattleRoom,
        sendBattleChatMessage,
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


