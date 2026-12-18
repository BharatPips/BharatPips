"use client";
import { isRootAdminSession } from "@/lib/rootAdmin";
import React, { useEffect, useState } from "react";
import {
  Activity,
  Award,
  BarChart3,
  Calendar,
  Check,
  Coins,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Heart,
  LineChart,
  Lock,
  LogOut,
  MessageSquare,
  Scale,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Swords,
  Target,
  Ticket,
  Trophy,
  User,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { usePlatform, CompetitionStatus, calcRequiredCapitalForLots } from "@/modules/auth/platformStore";
import { TRADER_AVATARS, TraderAvatarBadge, getTraderAvatar } from "@/data/traderAvatars";
import {
  MARKET_SYMBOLS,
  TimeframeKey,
  CandleBar,
  fetchHistoricalCandles,
  calcPositionPnl,
} from "@/data/marketFeed";
import { LightweightTradingChart } from "@/components/LightweightTradingChart";

type NavTab =
  | "profile"
  | "overview"
  | "trade"
  | "competitions"
  | "battles"
  | "wallet"
  | "rules"
  | "rank"
  | "kyc"
  | "support"
  | "settings"
  | "admin";

export default function BharatPipsApp() {
  const {
    state,
    authUser,
    authLoading,
    isRootAdmin,
    rootAdminEmail,
    supabaseConnected,
    sendRegisterOtp,
    verifyRegisterOtpAndCreateAccount,
    signInWithEmail,
    sendForgotPasswordOtp,
    verifyOtpAndResetPassword,
    signOutUser,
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
  } = usePlatform();

  const [authScreen, setAuthScreen] = useState<"login" | "register" | "forgot">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [otpSentFor, setOtpSentFor] = useState<"register" | "forgot" | null>(null);
  const [newPassInput, setNewPassInput] = useState("");
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [tab, setTab] = useState<NavTab>("competitions");
  const [adjustBpAmount, setAdjustBpAmount] = useState("500");
  const [adjustBpReason, setAdjustBpReason] = useState("Admin adjustment");
  const [modStatus, setModStatus] = useState<"Normal" | "Under Review" | "Suspended" | "Blocked">("Normal");
  const [modReason, setModReason] = useState("");
  const [maintEnabled, setMaintEnabled] = useState(false);
  const [maintTitle, setMaintTitle] = useState("System Upgrade in Progress");
  const [maintMsg, setMaintMsg] = useState("Aapka account aur BP 100% safe hai. Hum jald wapas aayenge - future traders milte hain, aapka account aapka wait kar raha hai.");
  const [maintEta, setMaintEta] = useState("Jald hi live");
  const [pauseSignups, setPauseSignups] = useState(false);
  const [pauseTopups, setPauseTopups] = useState(false);
  const [pauseTrades, setPauseTrades] = useState(false);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; action: string; target: string; reason: string; at: string }>>([]);
  const [adminSearch, setAdminSearch] = useState("");
  const [adminSearchedUser, setAdminSearchedUser] = useState("");
  const [cashTargetId, setCashTargetId] = useState("");
  const [cashAmountInput, setCashAmountInput] = useState("500");
  const [cashReasonInput, setCashReasonInput] = useState("Admin adjustment");
  const [kycAdminNote, setKycAdminNote] = useState("");
  const [couponCodeDraft, setCouponCodeDraft] = useState("");
  const [couponBonusType, setCouponBonusType] = useState<"PERCENT" | "BP">("PERCENT");
  const [couponBonusValue, setCouponBonusValue] = useState("");
  const [couponMinTopup, setCouponMinTopup] = useState("0");
  const [couponMaxUses, setCouponMaxUses] = useState("100");
  const [couponStartsAt, setCouponStartsAt] = useState("");
  const [couponExpiresAt, setCouponExpiresAt] = useState("");
  const [adminCouponRows, setAdminCouponRows] = useState<Array<{
    code: string;
    discountType: "PERCENT" | "BP";
    discountValue: number;
    minTopupBp: number;
    usedCount: number;
    maxUses: number;
    startsAt?: string;
    expiresAt?: string;
    active: boolean;
  }>>([]);
  const [compNameDraft, setCompNameDraft] = useState("");
  const [compEntryDraft, setCompEntryDraft] = useState("15");
  const [compCapitalDraft, setCompCapitalDraft] = useState("5000");
  const [compMinEntriesDraft, setCompMinEntriesDraft] = useState("1");
  const [compMaxEntriesDraft, setCompMaxEntriesDraft] = useState("500");
  const [compPublishMode, setCompPublishMode] = useState<"LIVE" | "HIDDEN">("LIVE");
  const [compRulesDraft, setCompRulesDraft] = useState({
    dailyDdOn: true, dailyDdPct: "5", dailyDdUsd: "250",
    maxDdOn: true, maxDdPct: "10", maxDdUsd: "500",
    profitOn: true, profitPct: "10", profitUsd: "500",
    trailingOn: false, trailingPct: "6", trailingUsd: "300",
    minDaysOn: false, minDays: "3",
    durationOn: false, durationDays: "30",
    maxLevOn: false, maxLev: "25",
    maxPosOn: false, maxPosUsd: "25000",
    maxOpenOn: false, maxOpen: "5",
    consistencyOn: false, consistencyPct: "40",
    minHoldOn: false, minHoldSec: "30",
    profitSplitOn: false, profitSplitPct: "80",
    noNews: false, noWeekend: false,
  });
  const [compRows, setCompRows] = useState<Array<{
    id: string;
    title: string;
    entryBp: number;
    capitalUsd: number;
    activeRulesCount: number;
    visibility: "LIVE" | "HIDDEN";
  }>>([]);
  const [adminCoupons, setAdminCoupons] = useState<Array<{ code: string; bp: number; usesLeft: number; active: boolean }>>([
    { code: "WELCOME500", bp: 500, usesLeft: 100, active: true },
  ]);
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [couponBpInput, setCouponBpInput] = useState("250");
  const [couponUsesInput, setCouponUsesInput] = useState("50");
  const [compTitleInput, setCompTitleInput] = useState("");
  const [compEntryInput, setCompEntryInput] = useState("100");
  const [compPrizeInput, setCompPrizeInput] = useState("5000");
  const [rulesLang, setRulesLang] = useState<"en" | "hi">("en");
  const [openRuleSec, setOpenRuleSec] = useState<string>("01");
  const [uiTheme, setUiTheme] = useState<"light" | "dark">("dark");
const [bannerMsg, setBannerMsg] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [reportTab, setReportTab] = useState<"weekly" | "monthly">("weekly");
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [creatingRoom, setCreatingRoom] = useState(false);
  const [busyRoomId, setBusyRoomId] = useState<string | null>(null);
  const [confirmEndRoomId, setConfirmEndRoomId] = useState<string | null>(null);
  const [roomInviteInputs, setRoomInviteInputs] = useState<Record<string, string>>({});
  const [roomChatInputs, setRoomChatInputs] = useState<Record<string, string>>({});
  const [battleViewTab, setBattleViewTab] = useState<"active" | "history">("active");

  const [playerSearchQuery, setPlayerSearchQuery] = useState("");
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [likesDeltaInput, setLikesDeltaInput] = useState("10");
  const [bioDraft, setBioDraft] = useState("");
  const bpBlockedBio = (txt: string) => {
    const terms = [
      "fuck", "shit", "bitch", "asshole", "bastard", "dick", "slut", "whore",
      "madarchod", "bhenchod", "bhosdike", "chutiya", "gaandu", "gandu", "randi",
      "laude", "lund", "mc", "bc", "kutta", "kutiya", "harami"
    ];
    const norm = String(txt || "").toLowerCase().replace(/[^a-z0-9]+/g, " ");
    const tokens = norm.split(/\s+/).filter(Boolean);
    return terms.some((t) => tokens.includes(t) || (t.length >= 5 && norm.includes(t)));
  };
  const bpBearer = async () => {
    try {
      if (typeof window === "undefined") return "";
      const direct = window.localStorage.getItem("sb-access-token") || "";
      if (direct) return direct;
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i) || "";
        if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
          const raw = window.localStorage.getItem(k) || "";
          const parsed = JSON.parse(raw);
          const tok = parsed?.access_token || parsed?.currentSession?.access_token || "";
          if (tok) return String(tok);
        }
      }
      return "";
    } catch {
      return "";
    }
  };

            const runCash = async (dir: "IN" | "OUT") => {
              const targetId = (cashTargetId || (matchedUser && matchedUser.userId) || "").trim().toUpperCase();
              const rawAmt = Math.abs(Number(cashAmountInput) || 0);
              if (!targetId || rawAmt <= 0) {
                notify("Target BP ID aur valid BP amount daalo", "err");
                return;
              }
              const deltaBp = dir === "IN" ? rawAmt : -rawAmt;
              const reason = (cashReasonInput || (dir === "IN" ? "Admin Cash In" : "Admin Cash Out")).trim();
              const token = await bpBearer();
              if (token) {
                const res = await fetch("/api/admin/cash-adjust", {
                  method: "POST",
                  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                  body: JSON.stringify({
                    targetUserId: targetId,
                    deltaBp,
                    reason,
                    idempotencyKey: crypto.randomUUID(),
                  }),
                });
                const json = await res.json();
                if (!res.ok || !json || !json.ok) {
                  notify((json && json.error) || "Cash adjust failed", "err");
                  return;
                }
              }
              const u = state.users && (state.users as any)[targetId];
              if (u) u.bpBalance = Math.max(0, Number(u.bpBalance || 0) + deltaBp);
              setAuditLogs((prev) => [
                { id: `AUD-${Date.now()}`, action: dir === "IN" ? `CASH_IN (+${rawAmt} BP)` : `CASH_OUT (-${rawAmt} BP)`, target: targetId, reason, at: new Date().toISOString() },
                ...prev,
              ]);
              notify(`${targetId} ${dir === "IN" ? "+" : "-"}${rawAmt} BP updated`, "ok");
            };

            const activeRulesCount = [
              compRulesDraft.dailyDdOn, compRulesDraft.maxDdOn, compRulesDraft.profitOn, compRulesDraft.trailingOn,
              compRulesDraft.minDaysOn, compRulesDraft.durationOn, compRulesDraft.maxLevOn, compRulesDraft.maxPosOn,
              compRulesDraft.maxOpenOn, compRulesDraft.consistencyOn, compRulesDraft.minHoldOn, compRulesDraft.profitSplitOn,
              compRulesDraft.noNews, compRulesDraft.noWeekend,
            ].filter(Boolean).length;

            const applyPreset = (preset: "standard" | "strict" | "none") => {
              if (preset === "none") {
                setCompRulesDraft((r) => ({
                  ...r,
                  dailyDdOn: false, maxDdOn: false, profitOn: false, trailingOn: false,
                  minDaysOn: false, durationOn: false, maxLevOn: false, maxPosOn: false,
                  maxOpenOn: false, consistencyOn: false, minHoldOn: false, profitSplitOn: false,
                  noNews: false, noWeekend: false,
                }));
              } else if (preset === "strict") {
                setCompRulesDraft((r) => ({
                  ...r,
                  dailyDdOn: true, maxDdOn: true, profitOn: true, trailingOn: true,
                  minDaysOn: true, durationOn: true, maxLevOn: true, maxPosOn: true,
                  maxOpenOn: true, consistencyOn: true, minHoldOn: true, profitSplitOn: true,
                  noNews: true, noWeekend: true,
                }));
              } else {
                setCompRulesDraft((r) => ({
                  ...r,
                  dailyDdOn: true, maxDdOn: true, profitOn: true, trailingOn: false,
                  minDaysOn: false, durationOn: false, maxLevOn: false, maxPosOn: false,
                  maxOpenOn: false, consistencyOn: false, minHoldOn: false, profitSplitOn: false,
                  noNews: false, noWeekend: false,
                }));
              }
            };

            return (
              <div className="space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#111622] border border-[#242d40] p-4">
                    <div className="text-xs text-slate-400">Total Registrations</div>
                    <div className="text-2xl font-bold text-white mt-1">{totalUsers}</div>
                  </div>
                  <div className="rounded-xl bg-[#111622] border border-[#242d40] p-4">
                    <div className="text-xs text-slate-400">New Users (24h)</div>
                    <div className="text-2xl font-bold text-sky-400 mt-1">{newUsers24h}</div>
                  </div>
                  <div className="rounded-xl bg-[#111622] border border-[#242d40] p-4">
                    <div className="text-xs text-slate-400">Total Users</div>
                    <div className="text-2xl font-bold text-white mt-1">{totalUsers}</div>
                  </div>
                  <div className="rounded-xl bg-[#111622] border border-[#242d40] p-4">
                    <div className="text-xs text-slate-400">Active Users</div>
                    <div className="text-2xl font-bold text-emerald-400 mt-1">{activeUsers}</div>
                  </div>
                </div>

                <div className="rounded-xl bg-[#111622] border border-[#242d40] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">User Directory (BP001+) & Per-User BP Cash-In / Cash-Out</h2>
                    <span className="px-2.5 py-0.5 rounded bg-[#171e2e] border border-[#242d40] text-[11px] font-mono text-slate-300">BP SEARCH</span>
                  </div>
                  <div className="flex gap-2">
                    <input value={adminSearch} onChange={(e) => setAdminSearch(e.target.value)} placeholder="Search by BP ID (e.g. BP001), Name, or Email" className="flex-1 min-w-0 px-3 py-2 rounded-lg text-xs" />
                    <button type="button" onClick={() => { setAdminSearchedUser(adminSearch.trim()); if (adminSearch.trim().toUpperCase().startsWith("BP")) setCashTargetId(adminSearch.trim().toUpperCase()); }} className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400">Search User</button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                    <input value={cashTargetId} onChange={(e) => setCashTargetId(e.target.value.toUpperCase())} placeholder="Target BP ID (e.g. BP002)" className="w-full min-w-0 px-3 py-2 rounded-lg font-mono" />
                    <input value={cashAmountInput} onChange={(e) => setCashAmountInput(e.target.value)} placeholder="BP Amount" className="w-full min-w-0 px-3 py-2 rounded-lg font-mono" />
                    <input value={cashReasonInput} onChange={(e) => setCashReasonInput(e.target.value)} placeholder="Reason / Note" className="sm:col-span-2 w-full min-w-0 px-3 py-2 rounded-lg" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => runCash("IN")} className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400">Cash In BP</button>
                    <button type="button" onClick={() => runCash("OUT")} className="px-4 py-2 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400">Cash Out BP</button>
                  </div>
                  <div className="rounded-lg bg-[#0d1118] border border-[#242d40] p-3 space-y-2">
                    <div className="text-xs font-semibold text-white">Adjust User Likes (Any Amount)</div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <input
                        type="number"
                        value={likesDeltaInput}
                        onChange={(e) => setLikesDeltaInput(e.target.value)}
                        placeholder="Likes delta (e.g. 50 or -10)"
                        className="w-48 px-3 py-1.5 rounded-lg font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => applyLikesDelta(cashTargetId || (matchedUser && matchedUser.userId) || "", Math.abs(Number(likesDeltaInput) || 0))}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400"
                      >
                        Add Likes
                      </button>
                      <button
                        type="button"
                        onClick={() => applyLikesDelta(cashTargetId || (matchedUser && matchedUser.userId) || "", -Math.abs(Number(likesDeltaInput) || 0))}
                        className="px-3.5 py-1.5 rounded-lg bg-rose-500 text-white font-semibold hover:bg-rose-400"
                      >
                        Remove Likes
                      </button>
                    </div>
                  </div>
                  {matchedUser && (
                    <div className="overflow-x-auto pt-2 space-y-2">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-[#242d40] text-[11px] text-slate-400 font-mono">
                            <th className="py-2 pr-3">BP ID</th>
                            <th className="py-2 pr-3">NAME</th>
                            <th className="py-2 pr-3">EMAIL</th>
                            <th className="py-2 pr-3">BP COINS</th>
                            <th className="py-2 pr-3">KYC</th>
                            <th className="py-2 pr-3">STATUS</th>
                            <th className="py-2">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b border-[#242d40]/60">
                            <td className="py-2.5 pr-3 font-mono text-emerald-400">{matchedUser.userId}</td>
                            <td className="py-2.5 pr-3 text-white">{matchedUser.nickname || "—"}</td>
                            <td className="py-2.5 pr-3 text-slate-300">{((matchedUser as any).kyc?.email || (matchedUser as any).accountStatus) || "—"}</td>
                            <td className="py-2.5 pr-3 font-mono text-white">{Number(matchedUser.bpBalance || 0)} BP</td>
                            <td className="py-2.5 pr-3 font-mono text-sky-300">{(matchedUser.kyc && matchedUser.kyc.status) || "Unverified"}</td>
                            <td className="py-2.5 pr-3 font-mono text-amber-300">{((matchedUser as any).accountStatus || "ACTIVE")}</td>
                            <td className="py-2.5 flex flex-wrap gap-1.5">
                              <button type="button" onClick={() => { setCashTargetId(matchedUser.userId); setInspectedUserId(matchedUser.userId); setKycAdminNote((matchedUser as any)?.kyc?.adminNote || (matchedUser as any)?.kyc?.note || ""); setBioDraft(String((matchedUser as any)?.bio || "")); }} className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px]">Inspect</button>
                              <button type="button" onClick={async () => { await adminSetKycStatus(matchedUser.userId, "Verified", kycAdminNote || "Approved by admin"); const token = await bpBearer(); if (token) await fetch("/api/admin/kyc", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ targetUserId: matchedUser.userId, status: "Verified", adminNote: kycAdminNote || "Approved by admin" }) }); notify(`${matchedUser.userId} KYC Verified`, "ok"); }} className="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[11px]">Verify KYC</button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <input value={kycAdminNote} onChange={(e) => setKycAdminNote(e.target.value)} placeholder="KYC review note / reason" className="w-full px-3 py-1.5 rounded-lg text-xs" />
                    </div>
                  )}
                  {inspectedUserId && (() => {
                    const targetU: any = (state.users as any)?.[inspectedUserId] || matchedUser;
                    if (!targetU) return null;
                    const kycObj: any = targetU.kyc || {};

                    const flattenObj = (obj: any, prefix = ""): Array<[string, string]> => {
                      if (!obj || typeof obj !== "object") return [];
                      const out: Array<[string, string]> = [];
                      for (const [k, v] of Object.entries(obj)) {
                        if (v === null || v === undefined || v === "") continue;
                        const keyPath = prefix ? `${prefix}.${k}` : k;
                        if (Array.isArray(v)) {
                          out.push([keyPath, v.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(", ")]);
                        } else if (typeof v === "object") {
                          out.push(...flattenObj(v, keyPath));
                        } else {
                          out.push([keyPath, String(v)]);
                        }
                      }
                      return out;
                    };

                    const flatKyc = flattenObj(kycObj);
                    const pickField = (keys: string[]) => {
                      for (const k of keys) {
                        const hit = flatKyc.find(([fk]) => fk.toLowerCase() === k.toLowerCase() || fk.toLowerCase().endsWith("." + k.toLowerCase()));
                        if (hit && hit[1]) return hit[1];
                      }
                      return "";
                    };

                    const avatarSrc =
                      targetU.avatarUrl || targetU.avatar_url || targetU.avatar || targetU.photoUrl || kycObj.avatarUrl || kycObj.photoUrl || "";
                    const emailVal = kycObj.email || targetU.email || pickField(["email", "mail"]) || "—";
                    const phoneVal = targetU.phone || kycObj.phone || pickField(["phone", "mobile", "phoneNumber", "mobileNumber"]) || "—";
                    const aadhaarVal = pickField(["aadhaar", "aadhar", "aadhaarNumber", "aadharNumber", "aadhaar_no", "uidai"]) || "—";
                    const panVal = pickField(["pan", "panNumber", "pan_no", "panCard"]) || "—";

                    const profileExtras = [
                      ["Email", emailVal],
                      ["Phone", phoneVal],
                      ["Bio", targetU.bio],
                      ["Likes", formatCompactCount(Number(targetU.likesCount ?? targetU.likes ?? 0))],
                      ["Country", targetU.country || pickField(["country"])],
                      ["Joined", targetU.createdAt || targetU.created_at],
                      ["Last Active", targetU.lastActiveAt || targetU.last_active_at || targetU.updatedAt],
                    ].filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "");

                    const initials = String(targetU.nickname || targetU.userId || "BP")
                      .trim()
                      .slice(0, 2)
                      .toUpperCase();

                    return (
                      <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
                        <div className="w-full max-w-2xl rounded-2xl bg-[#111622] border border-[#242d40] p-5 space-y-4 max-h-[85vh] overflow-y-auto">
                          <div className="flex items-start justify-between gap-3 border-b border-[#242d40] pb-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {avatarSrc && (String(avatarSrc).startsWith("http") || String(avatarSrc).startsWith("data:image")) ? (
                                <img
                                  src={String(avatarSrc)}
                                  alt={targetU.nickname || targetU.userId}
                                  className="w-12 h-12 rounded-xl object-cover border border-[#242d40] shrink-0"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center font-mono text-sm font-bold text-emerald-300 shrink-0">
                                  {initials}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-sm font-bold text-emerald-400">{targetU.userId}</span>
                                  <span className="text-base font-semibold text-white truncate">{targetU.nickname || "—"}</span>
                                  <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#171e2e] border border-[#242d40] text-amber-300">
                                    {targetU.accountStatus || "ACTIVE"}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-400 truncate mt-0.5">{emailVal}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setInspectedUserId(null)}
                              className="px-3 py-1 rounded-lg bg-[#171e2e] border border-[#242d40] text-xs text-slate-200 hover:bg-[#1f283d] shrink-0"
                            >
                              Close
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                            <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-3">
                              <div className="text-slate-400">BP Balance</div>
                              <div className="text-base font-mono font-bold text-emerald-400 mt-0.5">{Number(targetU.bpBalance || 0)} BP</div>
                            </div>
                            <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-3">
                              <div className="text-slate-400">KYC Status</div>
                              <div className="text-base font-mono font-bold text-sky-300 mt-0.5">{kycObj.status || "Unverified"}</div>
                            </div>
                            <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-3">
                              <div className="text-slate-400">User ID Key</div>
                              <div className="text-xs font-mono text-slate-200 mt-1 break-all">{targetU.id || targetU.userId}</div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-3">
                              <div className="text-slate-400">Aadhaar Number</div>
                              <div className="text-sm font-mono text-white mt-0.5 break-all">{aadhaarVal}</div>
                            </div>
                            <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-3">
                              <div className="text-slate-400">PAN Number</div>
                              <div className="text-sm font-mono text-white mt-0.5 break-all">{panVal}</div>
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-3 space-y-2">
                            <div className="text-xs font-semibold text-white">Profile Details</div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              {profileExtras.map(([label, val]) => (
                                <div key={String(label)} className="flex items-center justify-between gap-2 border-b border-[#242d40]/50 pb-1">
                                  <span className="text-slate-400">{label}</span>
                                  <span className="font-mono text-slate-100 text-right break-all">{String(val)}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-3 space-y-2">
                            <div className="text-xs font-semibold text-white">All KYC Fields</div>
                            {flatKyc.length === 0 ? (
                              <p className="text-xs text-slate-400">No KYC fields submitted.</p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                {flatKyc.map(([k, v]) => (
                                  <div key={k} className="flex items-center justify-between gap-2 border-b border-[#242d40]/50 pb-1">
                                    <span className="text-slate-400 font-mono">{k}</span>
                                    <span className="font-mono text-slate-100 text-right break-all">{v}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          
                          <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-3 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-white">User Bio (Max 300 chars, no gaali)</span>
                              <span className="font-mono text-slate-400">{(bioDraft || targetU.bio || "").length}/300</span>
                            </div>
                            <textarea
                              rows={3}
                              maxLength={300}
                              value={bioDraft !== "" ? bioDraft : String(targetU.bio || "")}
                              onChange={(e) => setBioDraft(e.target.value.slice(0, 300))}
                              placeholder="Apni pasand ka bio likho (max 300 letters)..."
                              className="w-full px-3 py-2 rounded-lg text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => saveUserBio(targetU.userId, bioDraft !== "" ? bioDraft : String(targetU.bio || ""))}
                              className="px-3.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400"
                            >
                              Save Bio
                            </button>
                          </div>
<div className="space-y-2">
                            <input
                              value={kycAdminNote}
                              onChange={(e) => setKycAdminNote(e.target.value)}
                              placeholder="KYC review note / reason"
                              className="w-full px-3 py-2 rounded-lg text-xs"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminSetKycStatus(targetU.userId, "Verified", kycAdminNote || "Approved by admin");
                                  const token = await bpBearer();
                                  if (token) {
                                    await fetch("/api/admin/kyc", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                                      body: JSON.stringify({ targetUserId: targetU.userId, status: "Verified", adminNote: kycAdminNote || "Approved by admin" }),
                                    });
                                  }
                                  notify(`${targetU.userId} KYC Verified`, "ok");
                                }}
                                className="px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400"
                              >
                                Verify KYC
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminSetKycStatus(targetU.userId, "Needs Fix", kycAdminNote || "Rejected by admin");
                                  const token = await bpBearer();
                                  if (token) {
                                    await fetch("/api/admin/kyc", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                                      body: JSON.stringify({ targetUserId: targetU.userId, status: "Rejected", adminNote: kycAdminNote || "Rejected by admin" }),
                                    });
                                  }
                                  notify(`${targetU.userId} KYC Rejected`, "err");
                                }}
                                className="px-3.5 py-2 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400"
                              >
                                Reject KYC
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="rounded-xl bg-[#111622] border border-[#242d40] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-white">Coupon Code Manager (Detailed Rules • Admin-Created Only)</h2>
                      <p className="text-[11px] text-slate-400">Optional in user topups; only active admin-created coupons within usage limit & expiry date are accepted.</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded bg-[#171e2e] border border-[#242d40] text-[11px] font-mono text-slate-300">COUPONS</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input value={couponCodeDraft} onChange={(e) => setCouponCodeDraft(e.target.value.toUpperCase())} placeholder="Code (e.g. BHARAT20)" className="px-3 py-2 rounded-lg font-mono" />
                    <select value={couponBonusType} onChange={(e) => setCouponBonusType(e.target.value as "PERCENT" | "BP")} className="px-3 py-2 rounded-lg">
                      <option value="PERCENT">Bonus %</option>
                      <option value="BP">Flat BP</option>
                    </select>
                    <input value={couponBonusValue} onChange={(e) => setCouponBonusValue(e.target.value)} placeholder="Bonus Value (% or BP)" className="px-3 py-2 rounded-lg font-mono" />
                    <input value={couponMinTopup} onChange={(e) => setCouponMinTopup(e.target.value)} placeholder="Min Topup BP (0 = Any)" className="px-3 py-2 rounded-lg font-mono" />
                    <input value={couponMaxUses} onChange={(e) => setCouponMaxUses(e.target.value)} placeholder="Max Total Users Limit" className="px-3 py-2 rounded-lg font-mono" />
                    <input type="datetime-local" value={couponExpiresAt} onChange={(e) => setCouponExpiresAt(e.target.value)} className="px-3 py-2 rounded-lg font-mono" />
                  </div>
                  <button type="button" onClick={async () => {
                    const code = couponCodeDraft.trim().toUpperCase();
                    const val = Number(couponBonusValue) || 0;
                    if (!code || val <= 0) { notify("Valid code aur bonus value daalo", "err"); return; }
                    const row = { code, discountType: couponBonusType as "PERCENT" | "BP", discountValue: val, minTopupBp: Math.max(0, Number(couponMinTopup) || 0), usedCount: 0, maxUses: Math.max(1, Number(couponMaxUses) || 100), startsAt: couponStartsAt || undefined, expiresAt: couponExpiresAt || undefined, active: true };
                    const token = await bpBearer();
                    if (token) {
                      const res = await fetch("/api/admin/ops", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ kind: "coupon_upsert", coupon: row }) });
                      const json = await res.json();
                      if (!res.ok || !json || !json.ok) { notify((json && json.error) || "Coupon save failed", "err"); return; }
                    }
                    setAdminCouponRows((prev) => [row, ...prev.filter((x) => x.code !== code)]);
                    setCouponCodeDraft("");
                    setCouponBonusValue("");
                    notify(`Coupon ${code} saved`, "ok");
                  }} className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400">Create Coupon</button>
                  <div className="overflow-x-auto pt-1">
                    <table className="w-full text-left text-xs border-collapse font-mono">
                      <thead>
                        <tr className="border-b border-[#242d40] text-[11px] text-slate-400">
                          <th className="py-2 pr-3">CODE</th>
                          <th className="py-2 pr-3">BONUS</th>
                          <th className="py-2 pr-3">MIN TOPUP</th>
                          <th className="py-2 pr-3">USED / MAX</th>
                          <th className="py-2 pr-3">VALID UNTIL</th>
                          <th className="py-2 pr-3">STATUS</th>
                          <th className="py-2">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminCouponRows.length === 0 ? (
                          <tr><td colSpan={7} className="py-3 text-slate-400 font-sans">No coupons created yet</td></tr>
                        ) : adminCouponRows.map((cp) => (
                          <tr key={cp.code} className="border-b border-[#242d40]/60">
                            <td className="py-2 pr-3 text-emerald-300">{cp.code}</td>
                            <td className="py-2 pr-3">{cp.discountType === "PERCENT" ? `${cp.discountValue}%` : `${cp.discountValue} BP`}</td>
                            <td className="py-2 pr-3">{cp.minTopupBp} BP</td>
                            <td className="py-2 pr-3">{cp.usedCount} / {cp.maxUses}</td>
                            <td className="py-2 pr-3">{cp.expiresAt ? cp.expiresAt.replace("T", " ") : "No expiry"}</td>
                            <td className="py-2 pr-3">{cp.active ? "ACTIVE" : "PAUSED"}</td>
                            <td className="py-2 flex gap-1.5">
                              <button type="button" onClick={async () => { const nextActive = !cp.active; setAdminCouponRows((prev) => prev.map((x) => (x.code === cp.code ? { ...x, active: nextActive } : x))); const token = await bpBearer(); if (token) await fetch("/api/admin/ops", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ kind: "coupon_upsert", coupon: { ...cp, active: nextActive } }) }); }} className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px]">{cp.active ? "Pause" : "Activate"}</button>
                              <button type="button" onClick={async () => { setAdminCouponRows((prev) => prev.filter((x) => x.code !== cp.code)); const token = await bpBearer(); if (token) await fetch("/api/admin/ops", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ kind: "coupon_delete", code: cp.code }) }); }} className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[11px]">Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-xl bg-[#111622] border border-[#242d40] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">Competition & Rules Builder</h2>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <button type="button" onClick={() => applyPreset("standard")} className="px-2.5 py-1 rounded bg-[#171e2e] border border-[#242d40] text-slate-200">Standard Preset</button>
                      <button type="button" onClick={() => applyPreset("strict")} className="px-2.5 py-1 rounded bg-[#171e2e] border border-[#242d40] text-amber-300">Strict Prop Preset</button>
                      <button type="button" onClick={() => applyPreset("none")} className="px-2.5 py-1 rounded bg-[#171e2e] border border-[#242d40] text-slate-400">Untick All</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input value={compNameDraft} onChange={(e) => setCompNameDraft(e.target.value)} placeholder="Competition Name" className="px-3 py-2 rounded-lg" />
                    <input value={compEntryDraft} onChange={(e) => setCompEntryDraft(e.target.value)} placeholder="Entry BP (e.g. 15)" className="px-3 py-2 rounded-lg font-mono" />
                    <input value={compCapitalDraft} onChange={(e) => setCompCapitalDraft(e.target.value)} placeholder="Capital ($)" className="px-3 py-2 rounded-lg font-mono" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <input value={compMinEntriesDraft} onChange={(e) => setCompMinEntriesDraft(e.target.value)} placeholder="Min Entries (e.g. 1)" className="px-3 py-2 rounded-lg font-mono" />
                    <input value={compMaxEntriesDraft} onChange={(e) => setCompMaxEntriesDraft(e.target.value)} placeholder="Max Entries (e.g. 500)" className="px-3 py-2 rounded-lg font-mono" />
                  </div>
                  <select value={compPublishMode} onChange={(e) => setCompPublishMode(e.target.value as "LIVE" | "HIDDEN")} className="w-full px-3 py-2 rounded-lg text-xs">
                    <option value="LIVE">Publish Live on Website</option>
                    <option value="HIDDEN">Save Hidden</option>
                  </select>
                  <button type="button" onClick={async () => {
                    const title = compNameDraft.trim();
                    if (!title) { notify("Competition Name daalo", "err"); return; }
                    const id = `COMP-${Date.now()}`;
                    const entryBp = Number(compEntryDraft) || 0;
                    const capitalUsd = Number(compCapitalDraft) || 5000;
                    const token = await bpBearer();
                    if (token) {
                      const res = await fetch("/api/admin/ops", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ kind: "competition_upsert", competition: { id, title, entryBp, prizePoolBp: entryBp * 10, capitalUsd, minEntries: Math.max(1, Number(compMinEntriesDraft) || 1), maxEntries: Math.max(1, Number(compMaxEntriesDraft) || 500), status: "Live", visibility: compPublishMode as "LIVE" | "HIDDEN", rules: compRulesDraft } }) });
                      const json = await res.json();
                      if (!res.ok || !json || !json.ok) { notify((json && json.error) || "Competition save failed", "err"); return; }
                    }
                    setCompRows((prev) => [{ id, title, entryBp, capitalUsd, activeRulesCount, visibility: compPublishMode }, ...prev]);
                    setCompNameDraft("");
                    notify(`Competition "${title}" published!`, "ok");
                  }} className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400">Save & Publish Competition</button>
                  {compRows.length > 0 && (
                    <div className="overflow-x-auto pt-2">
                      <table className="w-full text-left text-xs border-collapse font-mono">
                        <thead>
                          <tr className="border-b border-[#242d40] text-[11px] text-slate-400">
                            <th className="py-2 pr-3">COMPETITION</th>
                            <th className="py-2 pr-3">ENTRY BP</th>
                            <th className="py-2 pr-3">CAPITAL</th>
                            <th className="py-2 pr-3">ACTIVE RULES</th>
                            <th className="py-2 pr-3">VISIBILITY</th>
                            <th className="py-2">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {compRows.map((c) => (
                            <tr key={c.id} className="border-b border-[#242d40]/60">
                              <td className="py-2 pr-3 text-white">{c.title}</td>
                              <td className="py-2 pr-3">{c.entryBp} BP</td>
                              <td className="py-2 pr-3">${c.capitalUsd.toLocaleString("en-US")}</td>
                              <td className="py-2 pr-3">{c.activeRulesCount} rules</td>
                              <td className="py-2 pr-3 text-emerald-400">{c.visibility}</td>
                              <td className="py-2 flex gap-1.5">
                                <button type="button" onClick={async () => { const nextVis = c.visibility === "LIVE" ? "HIDDEN" : "LIVE"; setCompRows((prev) => prev.map((x) => (x.id === c.id ? { ...x, visibility: nextVis as "LIVE" | "HIDDEN" } : x))); const token = await bpBearer(); if (token) await fetch("/api/admin/ops", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ kind: "competition_upsert", competition: { id: c.id, title: c.title, entryBp: c.entryBp, capitalUsd: c.capitalUsd, visibility: nextVis } }) }); }} className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px]">{c.visibility === "LIVE" ? "Hide" : "Show"}</button>
                                <button type="button" onClick={async () => { setCompRows((prev) => prev.filter((x) => x.id !== c.id)); const token = await bpBearer(); if (token) await fetch("/api/admin/ops", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ kind: "competition_delete", id: c.id }) }); }} className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[11px]">Delete</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </main>
      </div>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D1117]/95 backdrop-blur border-t border-[#242d40] flex justify-around py-2 text-[11px]">
        <button
          onClick={() => setTab("competitions")}
          className={`flex flex-col items-center gap-0.5 ${tab === "competitions" ? "text-emerald-400 font-semibold" : "text-slate-400"}`}
        >
          <Trophy className="w-4 h-4" />
          <span>Competitions</span>
        </button>
        <button
          onClick={() => setTab("trade")}
          className={`flex flex-col items-center gap-0.5 ${tab === "trade" ? "text-emerald-400 font-semibold" : "text-slate-400"}`}
        >
          <LineChart className="w-4 h-4" />
          <span>Charts</span>
        </button>
        <button
          onClick={() => setTab("battles")}
          className={`flex flex-col items-center gap-0.5 ${tab === "battles" ? "text-emerald-400 font-semibold" : "text-slate-400"}`}
        >
          <Swords className="w-4 h-4" />
          <span>Battles</span>
        </button>
        <button
          onClick={() => setTab("wallet")}
          className={`flex flex-col items-center gap-0.5 ${tab === "wallet" ? "text-emerald-400 font-semibold" : "text-slate-400"}`}
        >
          <Wallet className="w-4 h-4" />
          <span>Wallet</span>
        </button>
        <button
          onClick={() => setTab("settings")}
          className={`flex flex-col items-center gap-0.5 ${
            ["settings", "profile", "rules", "overview", "kyc", "rank", "support", "admin"].includes(tab)
              ? "text-emerald-400 font-semibold"
              : "text-slate-400"
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
}
