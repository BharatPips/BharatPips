"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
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
  roleTitle: string;
  bpBalance: number;
  wins: number;
  losses: number;
  streak: number;
  likes: number;
  likedByMe: boolean;
  goalTitle: string;
  goalProgressPct: number;
  drawdownAlertPct: number;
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

const STORAGE_KEY = "bharatpips_clean_state_v1";
const ROOT_ADMIN_EMAIL = "bharatpipsofficial@gmail.com";

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

function createCleanInitialState(): PlatformState {
  return {
    currentUserId: "BP001",
    activeMode: "competition",
    users: {
      BP001: {
        userId: "BP001",
        nickname: "Trader_001",
        roleTitle: "Trader",
        bpBalance: 0,
        wins: 0,
        losses: 0,
        streak: 0,
        likes: 0,
        likedByMe: false,
        goalTitle: "",
        goalProgressPct: 0,
        drawdownAlertPct: 5,
        kyc: {
          fullName: "",
          aadhaarNumber: "",
          panNumber: "",
          email: "",
          mobile: "",
          cityState: "",
          instagramId: "",
          status: "Unverified",
          locked: false,
        },
      },
    },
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

interface PlatformContextValue {
  state: PlatformState;
  rootAdminEmail: string;
  supabaseConnected: boolean;
  setMode: (mode: AppMode) => void;
  toggleProfileLike: (targetUserId: string) => void;
  submitKyc: (payload: Omit<KycDetails, "status" | "locked" | "adminNote">) => { ok: boolean; error?: string };
  adminSetKycStatus: (userId: string, status: KycDetails["status"], adminNote?: string) => void;
  topupWallet: (inrAmount: number, couponCode?: string) => { ok: boolean; error?: string; finalInr?: number; bpCredited?: number };
  createCoupon: (coupon: Omit<CouponRule, "usedCount">) => void;
  joinCompetition: (compId: string) => { ok: boolean; message: string };
  transitionCompetitionStatus: (compId: string, nextStatus: CompetitionStatus) => { ok: boolean; message: string };
  createCompetition: (comp: Omit<CompetitionItem, "id" | "joinedIds" | "waitlistIds">) => void;
  triggerLossCheck: (lossPct: number, ruleLabel?: string) => void;
  dismissLossPopup: () => void;
  sendFriendRequest: (targetUserIdOrNick: string) => { ok: boolean; message: string };
  acceptFriendRequest: (fromUserId: string) => void;
  createPrivateBattle: (title: string, maxPlayers: number, startingCapitalBp: number, invitedIds: string[]) => { ok: boolean; message: string };
  sendSupportMessage: (threadUserId: string, asAdmin: boolean, text: string) => { ok: boolean; error?: string };
  getRemainingUserMessages4h: (userId: string) => number;
  resetLocalClean: () => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PlatformState>(() => createCleanInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);
  const [supabaseConnected, setSupabaseConnected] = useState(false);

  useEffect(() => {
    const sb = getSupabaseClient();
    setSupabaseConnected(Boolean(sb));

    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as PlatformState;
        setState(parsed);
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setNowMs(Date.now());
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }, [state, hydrated]);

  const resetLocalClean = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setState(createCleanInitialState());
  };

  const addAudit = (prev: PlatformState, action: string) => [
    { id: `AUD-${prev.adminAuditLogs.length + 1}`, action, timestamp: "Live" },
    ...prev.adminAuditLogs.slice(0, 49),
  ];

  const setMode = (mode: AppMode) => setState((prev) => ({ ...prev, activeMode: mode }));

  const toggleProfileLike = (targetUserId: string) => {
    setState((prev) => {
      const target = prev.users[targetUserId];
      if (!target) return prev;
      const nextLiked = !target.likedByMe;
      return {
        ...prev,
        users: {
          ...prev.users,
          [targetUserId]: {
            ...target,
            likedByMe: nextLiked,
            likes: Math.max(0, target.likes + (nextLiked ? 1 : -1)),
          },
        },
      };
    });
  };

  const submitKyc: PlatformContextValue["submitKyc"] = (payload) => {
    const uid = state.currentUserId;
    const existing = state.users[uid];
    if (!existing) return { ok: false, error: "User not found" };
    if (existing.kyc.locked && existing.kyc.status === "Verified") {
      return { ok: false, error: "KYC verified aur lock ho chuki hai. Change ke liye admin support se sampark karein." };
    }
    if (!payload.fullName.trim() || !payload.aadhaarNumber.trim() || !payload.panNumber.trim() || !payload.email.trim()) {
      return { ok: false, error: "Full Name, Aadhaar, PAN aur Email ID mandatory hain." };
    }

    setState((prev) => ({
      ...prev,
      users: {
        ...prev.users,
        [uid]: {
          ...existing,
          kyc: {
            ...payload,
            status: "Verified",
            locked: true,
            adminNote: undefined,
          },
        },
      },
      adminAuditLogs: addAudit(prev, `KYC Verified & Locked for ${uid}`),
    }));
    return { ok: true };
  };

  const adminSetKycStatus = (userId: string, status: KycDetails["status"], adminNote?: string) => {
    setState((prev) => {
      const u = prev.users[userId];
      if (!u) return prev;
      return {
        ...prev,
        users: {
          ...prev.users,
          [userId]: {
            ...u,
            kyc: {
              ...u.kyc,
              status,
              locked: status === "Verified" ? true : u.kyc.locked,
              adminNote,
            },
          },
        },
        adminAuditLogs: addAudit(prev, `Admin set KYC of ${userId} to ${status}`),
      };
    });
  };

  const topupWallet: PlatformContextValue["topupWallet"] = (inrAmount, rawCoupon) => {
    const uid = state.currentUserId;
    const user = state.users[uid];
    if (!user) return { ok: false, error: "User not found" };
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
      if (!coup || !coup.active) {
        return { ok: false, error: "Coupon code invalid ya inactive hai." };
      }
      if (new Date(coup.validUntil) < new Date("2026-12-15")) {
        return { ok: false, error: "Coupon ki validity expire ho chuki hai." };
      }
      if (coup.usedCount >= coup.maxTotalUses) {
        return { ok: false, error: "Coupon ki total usage limit poori ho chuki hai." };
      }
      const userUsed = state.userCouponUsage[uid]?.[code] || 0;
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

    setState((prev) => {
      const currUser = prev.users[uid];
      const txCount = (prev.walletLedger[uid] || []).length + 1;
      const nextCoupons = appliedCode
        ? prev.coupons.map((c) => (c.code === appliedCode ? { ...c, usedCount: c.usedCount + 1 } : c))
        : prev.coupons;
      const nextUsage = appliedCode
        ? {
            ...prev.userCouponUsage,
            [uid]: {
              ...(prev.userCouponUsage[uid] || {}),
              [appliedCode]: (prev.userCouponUsage[uid]?.[appliedCode] || 0) + 1,
            },
          }
        : prev.userCouponUsage;

      const tx: WalletTx = {
        id: `TX-${uid}-${txCount}`,
        type: "Topup",
        amountBp: bpCredited,
        inrPaid: finalInr,
        couponUsed: appliedCode,
        note: appliedCode ? `UPI Topup (${appliedCode} -₹${discountInr})` : "UPI Topup",
        timestamp: "Just now",
      };

      return {
        ...prev,
        coupons: nextCoupons,
        userCouponUsage: nextUsage,
        users: {
          ...prev.users,
          [uid]: {
            ...currUser,
            bpBalance: currUser.bpBalance + bpCredited,
          },
        },
        walletLedger: {
          ...prev.walletLedger,
          [uid]: [tx, ...(prev.walletLedger[uid] || [])],
        },
        adminAuditLogs: addAudit(prev, `${uid} topped up ₹${finalInr} (+${bpCredited} BP)`),
      };
    });

    return { ok: true, finalInr, bpCredited };
  };

  const createCoupon = (coupon: Omit<CouponRule, "usedCount">) => {
    const normalized: CouponRule = { ...coupon, code: coupon.code.trim().toUpperCase(), usedCount: 0 };
    setState((prev) => ({
      ...prev,
      coupons: [normalized, ...prev.coupons.filter((c) => c.code !== normalized.code)],
      adminAuditLogs: addAudit(prev, `Coupon created/updated: ${normalized.code}`),
    }));
  };

  const joinCompetition: PlatformContextValue["joinCompetition"] = (compId) => {
    const uid = state.currentUserId;
    const user = state.users[uid];
    const comp = state.competitions.find((c) => c.id === compId);
    if (!user || !comp) return { ok: false, message: "Competition ya user nahi mila." };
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

    setState((prev) => {
      const currComp = prev.competitions.find((c) => c.id === compId)!;
      const currUser = prev.users[uid];
      const deductBp = !isFull && currComp.entryType === "Paid" ? currComp.entryBp : 0;
      const txCount = (prev.walletLedger[uid] || []).length + 1;

      const updatedComp: CompetitionItem = isFull
        ? {
            ...currComp,
            waitlistIds: currComp.waitlistIds.includes(uid) ? currComp.waitlistIds : [...currComp.waitlistIds, uid],
          }
        : {
            ...currComp,
            joinedIds: [...currComp.joinedIds, uid],
          };

      const updatedLedger =
        deductBp > 0
          ? {
              ...prev.walletLedger,
              [uid]: [
                {
                  id: `TX-ENT-${uid}-${txCount}`,
                  type: "Entry" as const,
                  amountBp: -deductBp,
                  note: `Entry: ${currComp.title}`,
                  timestamp: "Just now",
                },
                ...(prev.walletLedger[uid] || []),
              ],
            }
          : prev.walletLedger;

      return {
        ...prev,
        users: {
          ...prev.users,
          [uid]: {
            ...currUser,
            bpBalance: currUser.bpBalance - deductBp,
          },
        },
        walletLedger: updatedLedger,
        competitions: prev.competitions.map((c) => (c.id === compId ? updatedComp : c)),
        adminAuditLogs: addAudit(prev, isFull ? `${uid} waitlisted for ${comp.id}` : `${uid} joined ${comp.id}`),
      };
    });

    return {
      ok: true,
      message: isFull ? "Seats full hain—aapko Waitlist mein add kar diya gaya hai." : `Joined ${comp.title}.`,
    };
  };

  const transitionCompetitionStatus: PlatformContextValue["transitionCompetitionStatus"] = (compId, nextStatus) => {
    const comp = state.competitions.find((c) => c.id === compId);
    if (!comp) return { ok: false, message: "Competition not found." };

    setState((prev) => {
      const target = prev.competitions.find((c) => c.id === compId)!;
      let nextUsers = prev.users;
      let nextLedger = prev.walletLedger;

      if (nextStatus === "Cancelled" && target.entryType === "Paid" && target.entryBp > 0) {
        nextUsers = { ...prev.users };
        nextLedger = { ...prev.walletLedger };
        for (const participantId of target.joinedIds) {
          const u = nextUsers[participantId];
          if (u) {
            const refundKey = `REFUND-${target.id}-${participantId}`;
            const alreadyRefunded = (nextLedger[participantId] || []).some((t) => t.id === refundKey);
            if (!alreadyRefunded) {
              nextUsers[participantId] = { ...u, bpBalance: u.bpBalance + target.entryBp };
              nextLedger[participantId] = [
                {
                  id: refundKey,
                  type: "Refund",
                  amountBp: target.entryBp,
                  note: `Auto-Cancel Refund (${target.title})`,
                  timestamp: "Just now",
                },
                ...(nextLedger[participantId] || []),
              ];
            }
          }
        }
      }

      return {
        ...prev,
        users: nextUsers,
        walletLedger: nextLedger,
        competitions: prev.competitions.map((c) => (c.id === compId ? { ...c, status: nextStatus } : c)),
        adminAuditLogs: addAudit(prev, `Competition ${compId} moved to ${nextStatus}`),
      };
    });

    return { ok: true, message: `Status updated to ${nextStatus}.` };
  };

  const createCompetition = (comp: Omit<CompetitionItem, "id" | "joinedIds" | "waitlistIds">) => {
    const newComp: CompetitionItem = {
      ...comp,
      id: `COMP-${state.competitions.length + 1}`,
      joinedIds: [],
      waitlistIds: [],
    };
    setState((prev) => ({
      ...prev,
      competitions: [newComp, ...prev.competitions],
      adminAuditLogs: addAudit(prev, `Created competition ${newComp.id}`),
    }));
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
    if (!match) return { ok: false, message: "Is ID ya Nickname se koi user nahi mila." };
    if (match.userId === state.currentUserId) return { ok: false, message: "Khud ko add nahi kar sakte." };
    if (state.friends.includes(match.userId)) return { ok: false, message: "Pehle se friend list mein hai." };

    setState((prev) => ({
      ...prev,
      friends: [...prev.friends, match.userId],
    }));
    return { ok: true, message: `${match.userId} add ho gaya.` };
  };

  const acceptFriendRequest = (fromUserId: string) => {
    setState((prev) => ({
      ...prev,
      incomingRequests: prev.incomingRequests.filter((id) => id !== fromUserId),
      friends: prev.friends.includes(fromUserId) ? prev.friends : [...prev.friends, fromUserId],
    }));
  };

  const createPrivateBattle: PlatformContextValue["createPrivateBattle"] = (
    title,
    maxPlayers,
    startingCapitalBp,
    invitedIds
  ) => {
    const clampedMax = Math.max(2, Math.min(10, maxPlayers));
    const uid = state.currentUserId;
    const me = state.users[uid];
    if (!me) return { ok: false, message: "User not found." };

    const uniqueParticipants = Array.from(new Set([uid, ...invitedIds])).slice(0, clampedMax);
    const players: BattlePlayer[] = uniqueParticipants.map((id) => ({
      userId: id,
      nickname: state.users[id]?.nickname || id,
      pnlPct: 0,
      status: "Active",
    }));

    const room: PrivateBattleRoom = {
      roomId: `BAT-${state.battles.length + 1}`,
      title: title.trim() || "Private Battle",
      maxPlayers: clampedMax,
      startingCapitalBp,
      durationLabel: "Live",
      players,
    };

    setState((prev) => ({
      ...prev,
      battles: [room, ...prev.battles],
    }));
    return { ok: true, message: `Battle Room ${room.roomId} ready hai.` };
  };

  const getRemainingUserMessages4h = (userId: string) => {
    if (!nowMs) return 10;
    const fourHoursMs = 4 * 60 * 60 * 1000;
    const cutoff = nowMs - fourHoursMs;
    const recent = (state.userMsgTimestamps[userId] || []).filter((ts) => ts > cutoff);
    return Math.max(0, 10 - recent.length);
  };

  const sendSupportMessage: PlatformContextValue["sendSupportMessage"] = (threadUserId, asAdmin, text) => {
    const clean = text.trim();
    if (!clean) return { ok: false, error: "Message khali nahi ho sakta." };

    const now = Date.now();
    const fourHoursMs = 4 * 60 * 60 * 1000;
    const cutoff = now - fourHoursMs;

    if (!asAdmin) {
      const recent = (state.userMsgTimestamps[threadUserId] || []).filter((ts) => ts > cutoff);
      if (recent.length >= 10) {
        return { ok: false, error: "4 ghante mein 10 messages ki limit poori ho chuki hai." };
      }
    }

    const threadList = state.supportThreads[threadUserId] || [];
    const msg: SupportMessage = {
      id: `MSG-${threadUserId}-${threadList.length + 1}`,
      senderRole: asAdmin ? "admin" : "user",
      senderId: asAdmin ? ROOT_ADMIN_EMAIL : threadUserId,
      text: clean,
      timestamp: "Just now",
    };

    setState((prev) => {
      const nextTimestamps = asAdmin
        ? prev.userMsgTimestamps
        : {
            ...prev.userMsgTimestamps,
            [threadUserId]: [...(prev.userMsgTimestamps[threadUserId] || []).filter((ts) => ts > cutoff), now],
          };

      return {
        ...prev,
        userMsgTimestamps: nextTimestamps,
        supportThreads: {
          ...prev.supportThreads,
          [threadUserId]: [...(prev.supportThreads[threadUserId] || []), msg],
        },
      };
    });

    return { ok: true };
  };

  return (
    <PlatformContext.Provider
      value={{
        state,
        rootAdminEmail: ROOT_ADMIN_EMAIL,
        supabaseConnected,
        setMode,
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
        resetLocalClean,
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
