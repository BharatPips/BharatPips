"use client";
import { AdminAvatar3D, AdminLogoSectionPicker } from "@/components/AdminAvatar3D";
import { getAdminLogo, isAdminCosmeticOwner, readAdminLogoId, writeAdminLogoId } from "@/lib/adminCosmetics";
import { getActiveRuleLabels, type CompetitionRulesMap } from "@/lib/competition-rules";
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
import { WalletTopupPayU } from "@/components/WalletTopupPayU";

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

  const [tab, setTab] = useState<NavTab>("trade");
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
  const [hiddenCompIds, setHiddenCompIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(localStorage.getItem("bp_hidden_comp_ids") || "[]"); } catch { return []; }
  });
  const bpGetBio = (uid: any, fallback: any = "") => {
    const id = String(uid || "").trim().toUpperCase();
    if (typeof window !== "undefined") {
      try {
        const map = JSON.parse(localStorage.getItem("bp_user_bios") || "{}");
        if (map && typeof map === "object") {
          const hit = map[id] ?? map[String(uid || "").trim()];
          if (typeof hit === "string" && hit.trim()) return hit;
        }
      } catch {}
    }
    return String(fallback || "");
  };
  const [bpBioTick, setBpBioTick] = useState(0);
  const bpIsAdminBioUser = (uid: any, u?: any) => {
    const id = String(uid || u?.userId || u?.id || "").trim().toUpperCase();
    const role = String(u?.role || u?.badge || "").toLowerCase();
    return id === "BP001" || role.includes("admin") || role.includes("root");
  };
  const bpReadBioMap = (): Record<string, string> => {
    if (typeof window === "undefined") return {};
    try {
      const rawMap = JSON.parse(localStorage.getItem("bp_user_bios") || "{}");
      if (!rawMap || typeof rawMap !== "object") return {};
      const norm: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawMap)) {
        if (typeof v === "string") norm[String(k).trim().toUpperCase()] = v;
      }
      return norm;
    } catch { return {}; }
  };
  useEffect(() => {
    const onBio = () => setBpBioTick((t) => t + 1);
    window.addEventListener("bp-bio-updated", onBio);
    return () => window.removeEventListener("bp-bio-updated", onBio);
  }, []);
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key || typeof window === "undefined") return;
    fetch(`${url}/rest/v1/profiles?select=user_id,bio`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        const cur = bpReadBioMap();
        let changed = false;
        for (const row of rows) {
          const id = String(row?.user_id || "").trim().toUpperCase();
          const b = typeof row?.bio === "string" ? row.bio : "";
          if (id && b.trim() && !cur[id]?.trim()) { cur[id] = b; changed = true; }
        }
        if (changed) { localStorage.setItem("bp_user_bios", JSON.stringify(cur)); window.dispatchEvent(new Event("bp-bio-updated")); }
      }).catch(() => {});
  }, []);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("bp_user_bios") || "{}");
      if (!saved || typeof saved !== "object") return;
      try { const saved = JSON.parse(localStorage.getItem("bp_user_bios") || "{}"); if (saved && typeof saved === "object" && (state as any)?.users) { for (const [k, v] of Object.entries(saved)) { const bioVal = String(v || "").trim(); if ((state as any).users[k] && bioVal && !String((state as any).users[k].bio || "").trim()) { (state as any).users[k].bio = bioVal; } } } } catch {}
    } catch {}
  }, []);
  useEffect(() => {
  }, []);
  const isCompVisible = (c: { id?: string; competition_id?: string; status?: string; visibility?: string }) => { const cid = String(c?.id || c?.competition_id || ""); if (!cid) return false; if (hiddenCompIds.includes(cid)) return false; const st = String(c?.status || "").toLowerCase(); const vis = String(c?.visibility || "").toUpperCase(); return st !== "closed" && vis !== "HIDDEN"; };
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
  const bpNextUserId = (existingIds: string[]) => {
  let maxNum = 0;
  for (const raw of existingIds || []) {
    const m = String(raw || "").trim().toUpperCase().match(/^BP(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  const next = maxNum + 1;
  const width = Math.max(3, String(next).length);
  return "BP" + String(next).padStart(width, "0");
};
  const bpSaveGenderLocal = (id: string, gender: string) => {
  try {
    if (typeof window === "undefined") return;
    const g = String(gender || "").toLowerCase();
    if (g === "male" || g === "female") {
      window.localStorage.setItem("bp_gender_" + String(id || "").toUpperCase(), g);
    } else {
      window.localStorage.removeItem("bp_gender_" + String(id || "").toUpperCase());
    }
  } catch {}
};
const bpLoadGenderLocal = (id: string) => {
  try {
    if (typeof window === "undefined") return "";
    const g = (window.localStorage.getItem("bp_gender_" + String(id || "").toUpperCase()) || "").toLowerCase();
    return g === "male" || g === "female" ? g : "";
  } catch {
    return "";
  }
};
const bpGenderSymbol = (gender: unknown) => {
  const g = String(gender || "").trim().toLowerCase();
  if (g === "male" || g === "m") return "♂";
  if (g === "female" || g === "f") return "♀";
  return "";
};
  const bpSavePhoneLocal = (id: string, phone: string) => {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("bp_phone_" + String(id || "").toUpperCase(), String(phone || ""));
  } catch {}
};
const bpLoadPhoneLocal = (id: string) => {
  try {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem("bp_phone_" + String(id || "").toUpperCase()) || "";
  } catch {
    return "";
  }
};
  const bpSaveBioLocal = (id: string, bio: string) => {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("bp_bio_" + String(id || "").toUpperCase(), String(bio || ""));
  } catch {}
};
const bpLoadBioLocal = (id: string) => {
  try {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem("bp_bio_" + String(id || "").toUpperCase()) || "";
  } catch {
    return "";
  }
};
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
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i) || "";
        if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
          const parsed = JSON.parse(window.localStorage.getItem(k) || "{}");
          const tok = parsed?.access_token || parsed?.currentSession?.access_token || "";
          if (tok) return String(tok);
        }
      }
      return "";
    } catch {
      return "";
    }
  };
  const [profileBioDraft, setProfileBioDraft] = useState("");
  const [editingProfileBio, setEditingProfileBio] = useState(false);
      const [adminLogoId, setAdminLogoId] = useState<string>(() => readAdminLogoId());
  const [bpToastOffsetX, setBpToastOffsetX] = useState(0);
  const [bpToastStartX, setBpToastStartX] = useState<number | null>(null);
  const [bioHydrateTick, setBioHydrateTick] = useState(0);

  const [chartArenaType, setChartArenaType] = useState<"competition" | "battle">("competition");
  const [selectedSymbol, setSelectedSymbol] = useState<string>("BTCUSDT");
  const [timeframe, setTimeframe] = useState<TimeframeKey>("15m");
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [orderLots, setOrderLots] = useState<number>(0.1);
  const [slInput, setSlInput] = useState<string>("");
  const [tpInput, setTpInput] = useState<string>("");
  const [previewSide, setPreviewSide] = useState<"BUY" | "SELL">("BUY");
  const [historyFilter, setHistoryFilter] = useState<"running" | "closed">("running");
  const [selectedRankCompId, setSelectedRankCompId] = useState<string>("");

  const [topupInr, setTopupInr] = useState<string>("500");
  const [couponInput, setCouponInput] = useState<string>("");

  const me = state.users[state.currentUserId];
  const isCurrentAdmin = isAdminCosmeticOwner(String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001"), String((me as any)?.role || "admin"));
    const activeAdminLogo = getAdminLogo(adminLogoId);
    const effectiveRootAdmin =
    Boolean(isRootAdmin) ||
    isRootAdminSession({
      email: (me as { email?: string } | undefined)?.email ?? (state as { user?: { email?: string } } | undefined)?.user?.email,
      userId: me?.userId,
    });
  const [profileNickInput, setProfileNickInput] = useState("");
  const [profileAvatarInput, setProfileAvatarInput] = useState("logo-candles");
  const [profileStyleInput, setProfileStyleInput] = useState("Intraday");
  const [profileGoalInput, setProfileGoalInput] = useState("");
  const [profileGoalPctInput, setProfileGoalPctInput] = useState(0);
  const [profileDdAlertInput, setProfileDdAlertInput] = useState(5);
  const [profilePublicReportsInput, setProfilePublicReportsInput] = useState(true);

  const [kycForm, setKycForm] = useState({
    fullName: "",
    aadhaarNumber: "",
    panNumber: "",
    email: "",
    mobile: "",
    cityState: "",
    phoneNumber: "",
    instagramId: "",
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const usersObj: any = (state as any)?.users || {};
        for (const k of Object.keys(usersObj)) {
          const localBio = bpLoadBioLocal(k);
          if (localBio && !usersObj[k]?.bio) {
            usersObj[k].bio = localBio;
          }
        }
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        const token = typeof bpBearer === "function" ? await bpBearer() : "";
        if (!url || !anonKey) return;
        const res = await fetch(`${url}/rest/v1/profiles?select=user_id,bio,gender,phone,gender`, {
          headers: {
            apikey: anonKey,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!res.ok) return;
        const rows: any[] = await res.json();
        if (!alive || !Array.isArray(rows)) return;
        for (const r of rows) {
          const id = String(r?.user_id || "").trim().toUpperCase();
          if (!id) continue;
          const dbBio = String(r?.bio || "").trim();
          const dbPhone = String(r?.phone || "").trim();
          const dbGender = String(r?.gender || "").trim().toLowerCase();
          const localGender = typeof bpLoadGenderLocal === "function" ? bpLoadGenderLocal(id) : "";
          const chosenGender = (dbGender === "male" || dbGender === "female") ? dbGender : localGender;
          if (chosenGender) {
            if (!usersObj[id]) usersObj[id] = { userId: id };
            usersObj[id].gender = chosenGender;
            if (dbGender === "male" || dbGender === "female") bpSaveGenderLocal(id, dbGender);
          }
          const localPhone = typeof bpLoadPhoneLocal === "function" ? bpLoadPhoneLocal(id) : "";
          const chosenPhone = dbPhone || localPhone;
          if (chosenPhone) {
            if (!usersObj[id]) usersObj[id] = { userId: id };
            usersObj[id].phone = chosenPhone;
            usersObj[id].phoneNumber = chosenPhone;
            if (usersObj[id].kyc) {
              usersObj[id].kyc.phone = chosenPhone;
              usersObj[id].kyc.phoneNumber = chosenPhone;
              usersObj[id].kyc.mobile = chosenPhone;
            }
            if (dbPhone && typeof bpSavePhoneLocal === "function") bpSavePhoneLocal(id, dbPhone);
          }
          const localBio = bpLoadBioLocal(id);
          const chosen = dbBio || localBio;
          if (chosen) {
            if (!usersObj[id]) usersObj[id] = { userId: id };
            usersObj[id].bio = chosen;
            if (dbBio) bpSaveBioLocal(id, dbBio);
          }
        }
        if (alive) setBioHydrateTick((t) => t + 1);
      } catch {}
    })();
    return () => { alive = false; };
    // bpHydrateBiosDone
  }, []);
  useEffect(() => {
    if (me) {
      setProfileNickInput(me.nickname || "");
      setProfileAvatarInput(me.avatarId || "logo-candles");
      setProfileStyleInput(me.tradingStyle || "Intraday");
      setProfileGoalInput(me.goalTitle || "");
      setProfileGoalPctInput(me.goalProgressPct ?? 0);
      setProfileDdAlertInput(me.drawdownAlertPct ?? 5);
      setProfilePublicReportsInput(me.publicReports !== false);
      setKycForm({
        fullName: me?.kyc?.fullName || "",
        aadhaarNumber: me?.kyc?.aadhaarNumber || "",
        panNumber: me?.kyc?.panNumber || "",
        email: me?.kyc?.email || authUser?.email || "",
        mobile: me?.kyc?.mobile || "",
        cityState: me?.kyc?.cityState || "", phoneNumber: "",
        instagramId: me?.kyc?.instagramId || "",
      });
    }
  }, [me, authUser]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const bars = await fetchHistoricalCandles(selectedSymbol, timeframe, 2000);
      if (!active) return;
      setCandles(bars);
      const lastP = bars[bars.length - 1]?.close;
      if (lastP) {
        await syncLivePricesAndCheckBreach({ [selectedSymbol]: lastP });
      }
    };
    load();
    const timer = setInterval(load, 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [selectedSymbol, timeframe]);

  useEffect(() => {
    if (!selectedRankCompId && state.competitions.length > 0) {
      setSelectedRankCompId(state.competitions[0].id);
    }
  }, [state.competitions, selectedRankCompId]);

  const [battleTitle, setBattleTitle] = useState("");
  const [battleDurationHours, setBattleDurationHours] = useState(24);
  const [battleCap, setBattleCap] = useState(1000);

  const [chatInput, setChatInput] = useState("");
  const [adminSelectedThreadUser, setAdminSelectedThreadUser] = useState("BP001");
  const [adminReplyInput, setAdminReplyInput] = useState("");

  const [newCode, setNewCode] = useState("");
  const [newDiscType, setNewDiscType] = useState<"FLAT_INR" | "PERCENT">("PERCENT");
  const [newDiscVal, setNewDiscVal] = useState(10);
  const [newMinInr, setNewMinInr] = useState(100);
  const [newValidUntil, setNewValidUntil] = useState("2027-12-31");
  const [newMaxUses, setNewMaxUses] = useState(100);
  const [newPerUser, setNewPerUser] = useState(1);

  const [compTitle, setCompTitle] = useState("");
  const [compEntryType, setCompEntryType] = useState<"Paid" | "FreeWithPass">("Paid");
  const [compEntryBp, setCompEntryBp] = useState(100);
  const [compPass, setCompPass] = useState("");
  const [compPrizeBp, setCompPrizeBp] = useState(1000);
  const [compMaxSeats, setCompMaxSeats] = useState(100);
  const [compMinSeats, setCompMinSeats] = useState(2);
  const [compDailyDd, setCompDailyDd] = useState(5);
  const [compTotalDd, setCompTotalDd] = useState(10);

  const [kycLookupId, setKycLookupId] = useState("BP001");
  const [editingKycDetails, setEditingKycDetails] = useState(false);

  const triggerHaptic = (pattern: number | number[] = 12) => {
    if (typeof window !== "undefined" && typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported vibration environments
      }
    }
  };

  const notify = (text: string, tone: "ok" | "err" = "ok") => {
    triggerHaptic(tone === "err" ? [18, 30, 18] : 10);
    setBannerMsg({ text, tone });
  };

  const clearAuthMessages = () => {
    setAuthError(null);
    setAuthNotice(null);
  };

  const handleCopyAccountId = async () => {
    if (!me?.userId) return;
    try {
      await navigator.clipboard.writeText(me.userId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      notify(me.userId);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthMessages();
    setSubmittingAuth(true);
    const res = await signInWithEmail(authEmail, authPass);
    setSubmittingAuth(false);
    if (!res.ok) setAuthError(res.error || "Login failed");
  };

  const handleSendRegisterOtp = async () => {
    clearAuthMessages();
    setSubmittingAuth(true);
    const res = await sendRegisterOtp(authEmail);
    setSubmittingAuth(false);
    if (!res.ok) {
      setAuthError(res.error || "OTP failed");
    } else {
      setOtpSentFor("register");
      setAuthNotice("OTP sent to email.");
    }
  };

  const handleVerifyRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthMessages();
    setSubmittingAuth(true);
    const res = await verifyRegisterOtpAndCreateAccount(authEmail, otpInput, authPass);
    setSubmittingAuth(false);
    if (!res.ok) {
      setAuthError(res.error || "Verification failed");
    } else if (res.accountNumber) {
      notify(`Account ${res.accountNumber} created.`);
    }
  };

  const handleSendForgotOtp = async () => {
    clearAuthMessages();
    setSubmittingAuth(true);
    const res = await sendForgotPasswordOtp(authEmail);
    setSubmittingAuth(false);
    if (!res.ok) {
      setAuthError(res.error || "OTP failed");
    } else {
      setOtpSentFor("forgot");
      setAuthNotice("Reset OTP sent to email.");
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthMessages();
    setSubmittingAuth(true);
    const res = await verifyOtpAndResetPassword(authEmail, otpInput, newPassInput);
    setSubmittingAuth(false);
    if (!res.ok) {
      setAuthError(res.error || "Reset failed");
    } else {
      notify("Password updated.");
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#090c11] text-slate-100 flex items-center justify-center text-sm">
        Loading BharatPips...
      </div>
    );
  }

  if (!authUser || !me) {
return (
    <div className="min-h-screen bg-[#090c11] text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-6 shadow-2xl space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
          <img src="/logo.png" alt="BharatPips" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} style={{ height: "38px", width: "auto", maxWidth: "150px", objectFit: "contain" }} className="rounded-lg bg-[#131926] px-2 py-1 border border-[#242d40]/80 shrink-0 overflow-hidden" />
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-[#00b386]/30">
              {supabaseConnected ? "Live" : "Offline"}
            </span>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-[#171e2e] p-1 border border-[#242d40] text-xs">
            <button
              type="button"
              onClick={() => {
                setAuthScreen("login");
                clearAuthMessages();
              }}
              className={`py-2 rounded-lg font-semibold transition ${
                authScreen === "login" ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl" : "text-slate-400 hover:text-slate-100"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthScreen("register");
                clearAuthMessages();
              }}
              className={`py-2 rounded-lg font-semibold transition ${
                authScreen === "register" ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl" : "text-slate-400 hover:text-slate-100"
              }`}
            >
              Registration
            </button>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
              {authError}
            </div>
          )}

          {authNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-[#00b386]/40 text-xs text-emerald-200">
              {authNotice}
            </div>
          )}

          {authScreen === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-100 block mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2.5 text-slate-100"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-100">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthScreen("forgot");
                      setOtpSentFor(null);
                      clearAuthMessages();
                    }}
                    className="text-emerald-400 hover:underline font-medium"
                  >
                    Forgot Password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  placeholder="Password"
                  className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2.5 text-slate-100"
                />
              </div>

              <button
                disabled={submittingAuth}
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold hover:bg-emerald-400 disabled:opacity-60"
              >
                {submittingAuth ? "Signing in..." : "Login"}
              </button>
            </form>
          )}

          {authScreen === "register" && (
            <form onSubmit={handleVerifyRegisterSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-100 block mb-1">Email</label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="flex-1 bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2.5 text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={submittingAuth}
                    onClick={handleSendRegisterOtp}
                    className="px-3 py-2 rounded-xl bg-[#111622] border border-slate-600 text-emerald-400 font-semibold hover:bg-slate-700 shrink-0"
                  >
                    {otpSentFor === "register" ? "Resend OTP" : "Send OTP"}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-slate-100 block mb-1">OTP Code</label>
                <input
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="6-digit OTP"
                  className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2.5 text-slate-100 font-mono num-tabular"
                />
              </div>

              <div>
                <label className="text-slate-100 block mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2.5 text-slate-100"
                />
              </div>

              <button
                disabled={submittingAuth}
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold hover:bg-emerald-400 disabled:opacity-60"
              >
                {submittingAuth ? "Verifying..." : "Verify OTP & Create Account"}
              </button>
            </form>
          )}

          {authScreen === "forgot" && (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-100 block mb-1">Email</label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="flex-1 bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2.5 text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={submittingAuth}
                    onClick={handleSendForgotOtp}
                    className="px-3 py-2 rounded-xl bg-[#111622] border border-slate-600 text-emerald-400 font-semibold hover:bg-slate-700 shrink-0"
                  >
                    {otpSentFor === "forgot" ? "Resend OTP" : "Send OTP"}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-slate-100 block mb-1">OTP Code</label>
                <input
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="6-digit OTP"
                  className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2.5 text-slate-100 font-mono num-tabular"
                />
              </div>

              <div>
                <label className="text-slate-100 block mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2.5 text-slate-100"
                />
              </div>

              <button
                disabled={submittingAuth}
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold hover:bg-emerald-400 disabled:opacity-60"
              >
                {submittingAuth ? "Updating..." : "Verify OTP & Reset Password"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthScreen("login");
                  clearAuthMessages();
                }}
                className="w-full py-2 rounded-xl bg-[#171e2e] text-slate-100 hover:text-slate-100 border border-[#242d40]"
              >
                Back to Login
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const remaining4h = getRemainingUserMessages4h(me.userId);
  const myThread = state.supportThreads[me.userId] || [];
  const adminThread = state.supportThreads[adminSelectedThreadUser] || [];
  const myAccounts = state.tradingAccounts.filter((a) => a.userId === me.userId);
  const myBattleRooms = state.battles.filter(
    (b) => (b.status === "Waiting" || b.status === "Live") && b.players.some((p) => p.userId === me.userId)
  );
  const activeBattleRoomIds = new Set(myBattleRooms.map((b) => b.roomId));

  const arenaAccounts = myAccounts.filter((a) =>
    chartArenaType === "battle"
      ? a.accountType === "battle" && activeBattleRoomIds.has(a.referenceId)
      : a.accountType === "competition"
  );

  const activeAcc =
    arenaAccounts.find((a) => a.id === state.selectedTradingAccountId) || arenaAccounts[0] || null;

  const activeSymbolSpec = MARKET_SYMBOLS.find((m) => m.symbol === selectedSymbol) || MARKET_SYMBOLS[0];
  const liveMarketPrice = candles[candles.length - 1]?.close || 100;

  const myPositions = state.positions.filter((p) => p.userId === me.userId);
  const accPositions = activeAcc ? myPositions.filter((p) => p.accountId === activeAcc.id) : [];
  const runningPositions = accPositions.filter((p) => p.status === "OPEN");
  const closedPositions = accPositions.filter((p) => p.status === "CLOSED");

  const liveFloatingPnl = runningPositions.reduce((sum, p) => {
    const spec = MARKET_SYMBOLS.find((m) => m.symbol === p.symbol) || MARKET_SYMBOLS[0];
    const px = p.symbol === selectedSymbol ? liveMarketPrice : Number((state as unknown as { prices?: Record<string, number> }).prices?.[p.symbol] ?? p.entryPrice);
    return sum + calcPositionPnl(p.side, p.lots, p.entryPrice, px, spec.contractSize, p.swapCost);
  }, 0);

  const spreadRate = Number((activeSymbolSpec as { spreadPct?: number; spread?: number }).spreadPct ?? (activeSymbolSpec as { spread?: number }).spread ?? 0.0004); const swapLongRate = Number((activeSymbolSpec as { swapLong?: number }).swapLong ?? -0.45); const swapShortRate = Number((activeSymbolSpec as { swapShort?: number }).swapShort ?? -0.15); const askPrice = liveMarketPrice * (1 + (Number.isFinite(spreadRate) ? spreadRate : 0.0004)); const bidPrice = liveMarketPrice; const previewSwapVal = ((previewSide === "BUY" ? swapLongRate : swapShortRate) * (Number(orderLots) || 0)); const computedEquity = activeAcc ? Number((activeAcc.balance + liveFloatingPnl).toFixed(2)) : 0;

  const inspectedTrader = inspectedUserId ? state.users[inspectedUserId] : null;
  const searchTrimmed = playerSearchQuery.trim().toLowerCase();
  const matchedPlayers = Object.values(state.users).filter((u: any) => {
    if (u.userId === me.userId) return false;
    if (!searchTrimmed) return false;
    return (
      u.userId.toLowerCase().includes(searchTrimmed) ||
      u.nickname.toLowerCase().includes(searchTrimmed)
    );
  });

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateProfileDetails({
      nickname: profileNickInput,
      avatarId: profileAvatarInput,
      tradingStyle: profileStyleInput,
      goalTitle: profileGoalInput,
      goalProgressPct: profileGoalPctInput,
      drawdownAlertPct: profileDdAlertInput,
      publicReports: profilePublicReportsInput,
    });
    setSavingProfile(false);
    notify(res.ok ? "Profile saved." : res.error || "Save failed.", res.ok ? "ok" : "err");
  };

  const handleKycSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (me?.kyc?.locked) {
      const res = await updateKycEditableDetails({
        fullName: kycForm.fullName,
        cityState: kycForm.cityState,
        instagramId: kycForm.instagramId,
      });
      if (res.ok) setEditingKycDetails(false);
      notify(res.ok ? "KYC details updated." : res.error || "Update failed.", res.ok ? "ok" : "err");
      return;
    }
    const res = await submitKyc(kycForm);
    notify(res.ok ? "KYC verified & locked." : res.error || "Error", res.ok ? "ok" : "err");
  };

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await topupWallet(Number(topupInr), couponInput);
    notify(
      res.ok ? `Topup: ₹${res.finalInr} (+${res.bpCredited} BP)` : res.error || "Topup failed",
      res.ok ? "ok" : "err"
    );
  };

  const handlePlaceOrder = async (side: "BUY" | "SELL") => {
    setPreviewSide(side);
    const parsedSl = slInput.trim() ? Number(slInput) : null;
    const parsedTp = tpInput.trim() ? Number(tpInput) : null;
    const res = await placeMarketTrade({
      symbol: selectedSymbol,
      side,
      lots: orderLots,
      marketPrice: liveMarketPrice,
      slPrice: parsedSl && Number.isFinite(parsedSl) && parsedSl > 0 ? parsedSl : null,
      tpPrice: parsedTp && Number.isFinite(parsedTp) && parsedTp > 0 ? parsedTp : null,
    });
    notify(res.message, res.ok ? "ok" : "err");
  };

  const totalMatches = me.wins + me.losses;
  const winRatePct = totalMatches > 0 ? Math.round((me.wins / totalMatches) * 100) : 0;
  const activeCompsCount = state.competitions.filter((c) => c.joinedIds.includes(me.userId)).length;
  const activeBattlesCount = myBattleRooms.length;
  const clampedGoalPct = Math.max(0, Math.min(100, me.goalProgressPct || 0));
  const currentAvatar = getTraderAvatar(me.avatarId);
  const pickedAvatar = getTraderAvatar(profileAvatarInput);

  const settingsMenuItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "profile", label: "Profile", icon: <User className="w-4 h-4" /> },
    { id: "competitions", label: "Competitions", icon: <Trophy className="w-4 h-4" /> },
    { id: "battles", label: "Battles", icon: <Swords className="w-4 h-4" /> },
    { id: "wallet", label: "Wallet", icon: <Wallet className="w-4 h-4" /> },
    { id: "rules", label: "Rules", icon: <Scale className="w-4 h-4" /> },
    { id: "trade", label: "Charts", icon: <LineChart className="w-4 h-4" /> },
    { id: "overview", label: "Overview", icon: <Activity className="w-4 h-4" /> },
    { id: "kyc", label: "KYC", icon: <ShieldCheck className="w-4 h-4" /> },
    { id: "rank", label: "Rank", icon: <Award className="w-4 h-4" /> },
    { id: "support", label: "Support", icon: <MessageSquare className="w-4 h-4" /> },
    ...(effectiveRootAdmin ? [{ id: "admin" as const, label: "Admin", icon: <Crown className="w-4 h-4" /> }] : []),
  ];

  const filteredRanks = state.competitionRanks.filter(
    (r) => !selectedRankCompId || r.competitionId === selectedRankCompId
  );
return (
    <div className="min-h-screen bg-[#090c11] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#242d40]/90 bg-[#0D1117]/95 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="BharatPips" style={{ height: "38px", width: "auto", maxWidth: "150px", objectFit: "contain" }} className="rounded-lg bg-[#131926] px-2 py-1 border border-[#242d40]/80 shrink-0" />
          <TraderAvatarBadge avatarId={me.avatarId} size="sm" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-[#00b386]/30 font-mono num-tabular font-semibold">
                #{me.userId}
              </span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full border ${
                  me?.kyc?.status === "Verified"
                    ? "bg-emerald-500/15 text-emerald-400 border-[#00b386]/30"
                    : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                }`}
              >
                KYC: {me?.kyc?.status}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{authUser.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono num-tabular font-semibold tabular-nums">
            <Coins className="w-4 h-4" />
            <span>{me.bpBalance.toLocaleString()} BP</span>
          </div>

          <button
            type="button"
            onClick={() => setUiTheme((prev) => (prev === "dark" ? "light" : "dark"))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171e2e] border border-[#242d40] text-slate-100 text-xs font-semibold"
          >
            <span>{uiTheme === "dark" ? "Light" : "Dark"}</span>
          </button>

          <button
            onClick={signOutUser}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#171e2e] border border-[#242d40] text-slate-100 hover:text-slate-100 text-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {bannerMsg && (
        <div
          className={`mx-4 mt-3 px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between ${
            bannerMsg.tone === "err"
              ? "bg-rose-950/60 border-rose-500/40 text-rose-200"
              : "bg-[#171e2e] border-[#00b386]/40 text-emerald-200"
          }`}
        >
          <span>{bannerMsg.text}</span>
          <button onClick={() => setBannerMsg(null)} className="text-slate-400 hover:text-slate-100 ml-4">
            Close
          </button>
        </div>
      )}

      {confirmEndRoomId && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#131824] border border-rose-500/40 p-5 shadow-2xl space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-100">End Battle Confirmation</h3>
            <p className="text-slate-100 leading-relaxed">
              Room <span className="font-mono num-tabular text-amber-300">{confirmEndRoomId}</span> end karne ke baad final result publish hoga.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busyRoomId === confirmEndRoomId}
                onClick={async () => {
                  setBusyRoomId(confirmEndRoomId);
                  const res = await endBattleRoom(confirmEndRoomId);
                  setBusyRoomId(null);
                  setConfirmEndRoomId(null);
                  notify(res.message, res.ok ? "ok" : "err");
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 text-slate-100 font-semibold hover:bg-rose-400 disabled:opacity-60"
              >
                {busyRoomId === confirmEndRoomId ? "Ending..." : "Confirm End"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmEndRoomId(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#111622] text-slate-100 font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {inspectedTrader && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#131824] border border-[#242d40] p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <TraderAvatarBadge avatarId={inspectedTrader.avatarId} size="lg" />
                <div>
                  <h3 className="text-base font-bold text-slate-100">{inspectedTrader.nickname}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs font-mono num-tabular text-emerald-400">#{inspectedTrader.userId}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#171e2e] border border-[#242d40] text-emerald-400">
                      {inspectedTrader.tradingStyle}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedUserId(null)}
                className="p-1.5 rounded-lg bg-[#171e2e] border border-[#242d40] text-slate-400 hover:text-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-3 rounded-xl bg-[#171e2e]/90 border border-[#242d40]">
                <div className="text-[10px] text-slate-400">Record</div>
                <div className="font-mono num-tabular font-bold text-slate-100 mt-0.5">
                  {inspectedTrader.wins}W / {inspectedTrader.losses}L
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#171e2e]/90 border border-[#242d40]">
                <div className="text-[10px] text-slate-400">Streak</div>
                <div className="font-mono num-tabular font-bold text-emerald-400 mt-0.5">{inspectedTrader.streak}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#171e2e]/90 border border-[#242d40]">
                <div className="text-[10px] text-slate-400">Likes</div>
                <div className="font-mono num-tabular font-bold text-rose-400 mt-0.5">{inspectedTrader.likes}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={inspectedTrader.likedByMe}
                onClick={async () => {
                  const res = await toggleProfileLike(inspectedTrader.userId);
                  if (!res.ok && res.message) notify(res.message, "err");
                  else notify(`Liked #${inspectedTrader.userId}`);
                }}
                className={`flex-1 py-2.5 px-3 rounded-xl font-semibold text-xs inline-flex items-center justify-center gap-1.5 border ${
                  inspectedTrader.likedByMe
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : "bg-[#171e2e] text-slate-100 border-[#242d40] hover:border-rose-500/40"
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${inspectedTrader.likedByMe ? "fill-rose-400 text-rose-400" : ""}`} />
                <span>{inspectedTrader.likedByMe ? `Liked (${inspectedTrader.likes})` : `Like (${inspectedTrader.likes})`}</span>
              </button>

              {inspectedTrader.userId !== me.userId && !state.friends.includes(inspectedTrader.userId) && (
                <button
                  type="button"
                  disabled={state.outgoingRequests.includes(inspectedTrader.userId)}
                  onClick={async () => {
                    const res = await sendFriendRequest(inspectedTrader.userId);
                    notify(res.message, res.ok ? "ok" : "err");
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400 disabled:opacity-60"
                >
                  {state.outgoingRequests.includes(inspectedTrader.userId) ? "Request Sent" : "Add Friend"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {state.activeLossPopup && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#131824] border border-rose-500/40 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                Risk Guard
              </span>
              <span className="text-xs font-mono num-tabular text-slate-400">#{me.userId}</span>
            </div>
            {state.activeLossPopup.ruleBreached && (
              <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200">
                {state.activeLossPopup.ruleBreached}
              </div>
            )}
            <p className="text-sm leading-relaxed text-slate-100">{state.activeLossPopup.message}</p>
            <div className="flex gap-2.5 pt-1">
              <button
                onClick={() => {
                  dismissLossPopup();
                  setTab("overview");
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400 transition"
              >
                Take Break
              </button>
              <button
                onClick={dismissLossPopup}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#111622] text-slate-100 font-medium text-xs hover:bg-slate-700 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row">
        <aside className="hidden md:flex md:w-56 shrink-0 flex-col border-r border-[#242d40]/80 bg-[#0B0F15] p-3 gap-1">
          {settingsMenuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-left transition ${
                tab === item.id
                  ? "bg-emerald-500/15 text-emerald-400 border border-[#00b386]/30"
                  : "text-slate-400 hover:bg-[#171e2e] hover:text-slate-100"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
          

          <button
            onClick={signOutUser}
            className="mt-auto flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/10"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </aside>

        <main className="flex-1 p-4 pb-24 md:pb-6 max-w-5xl w-full mx-auto space-y-4">
          {tab === "settings" && (
            <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Settings className="w-4 h-4 text-emerald-400" /> Settings
                </h1>
                <span className="text-xs font-mono num-tabular text-slate-400">#{me.userId}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {settingsMenuItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-[#171e2e]/90 border border-[#242d40] hover:border-[#00b386]/40 text-xs font-medium text-slate-100 text-left transition"
                  >
                    <span className="text-emerald-400">{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={signOutUser}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/35 font-semibold text-xs flex items-center justify-center gap-2 hover:bg-rose-500/25"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          )}

          {(tab === "profile" || tab === "overview") && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <TraderAvatarBadge avatarId={me.avatarId} size="lg" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-xl font-bold text-slate-100 tracking-tight">{me.nickname}</h1>
                        <button
                          type="button"
                          onClick={handleCopyAccountId}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#171e2e] text-emerald-400 border border-[#242d40] font-mono num-tabular text-xs font-semibold hover:bg-slate-200/25 transition"
                        >
                          <span>#{me.userId}</span>
                          {copiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {me.roleTitle} • <span className="text-emerald-400">{me.tradingStyle}</span> •{" "}
                        <span className="text-slate-100">{currentAvatar.label}</span> • Alert:{" "}
                        <span className="font-mono num-tabular text-amber-300">{me.drawdownAlertPct}%</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      disabled={me.likedByMe}
                      onClick={async () => {
                        const res = await toggleProfileLike(me.userId);
                        if (!res.ok && res.message) notify(res.message, "err");
                      }}
                      className={`py-2 px-3.5 rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 border transition ${
                        me.likedByMe
                          ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                          : "bg-[#171e2e] text-slate-100 border-[#242d40] hover:border-rose-500/40"
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${me.likedByMe ? "fill-rose-400 text-rose-400" : ""}`} />
                      <span className="font-mono num-tabular tabular-nums">{me.likedByMe ? `Liked (${me.likes})` : `Like (${me.likes})`}</span>
                    </button>
                    <button
                      onClick={() => setTab("wallet")}
                      className="py-2 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400 transition"
                    >
                      + Topup BP
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#171e2e] border border-[#242d40]/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-100">
                      <Target className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{me.goalTitle || "Trading Goal"}</span>
                    </span>
                    <span className="font-mono num-tabular text-emerald-400 font-semibold tabular-nums">{clampedGoalPct}%</span>
                  </div>
                  </div>
                </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl">
                  <div className="text-[11px] text-slate-400">BP Balance</div>
                  <div className="text-lg font-mono num-tabular font-bold text-amber-300 tabular-nums mt-0.5">
                    {me.bpBalance.toLocaleString()} BP
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl">
                  <div className="text-[11px] text-slate-400">Win Rate</div>
                  <div className="text-lg font-mono num-tabular font-bold text-slate-100 tabular-nums mt-0.5">
                    {winRatePct}% <span className="text-xs text-slate-400 font-normal">({me.wins}W/{me.losses}L)</span>
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl">
                  <div className="text-[11px] text-slate-400">Streak & Events</div>
                  <div className="text-lg font-mono num-tabular font-bold text-emerald-400 tabular-nums mt-0.5">
                    {me.streak} <span className="text-xs text-slate-400 font-normal">• {activeCompsCount + activeBattlesCount}</span>
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl">
                  <div className="text-[11px] text-slate-400">Likes</div>
                  <div className="text-lg font-mono num-tabular font-bold text-rose-400 tabular-nums mt-0.5">{me.likes}</div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-400" />
                    <h2 className="text-xs sm:text-sm font-bold text-slate-100">Performance Report</h2>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                        me.publicReports
                          ? "bg-emerald-500/10 text-emerald-400 border-[#00b386]/30"
                          : "bg-[#111622] text-slate-400 border-[#242d40]"
                      }`}
                    >
                      {me.publicReports ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {me.publicReports ? "Public" : "Private"}
                    </span>
                  </div>

                  <div className="flex rounded-lg bg-[#171e2e] p-0.5 border border-[#242d40] text-xs">
                    <button
                      type="button"
                      onClick={() => setReportTab("weekly")}
                      className={`px-2.5 py-1 rounded-md transition ${
                        reportTab === "weekly" ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold" : "text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      Weekly
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTab("monthly")}
                      className={`px-2.5 py-1 rounded-md transition ${
                        reportTab === "monthly" ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold" : "text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      Monthly
                    </button>
                  </div>
                </div>

                {reportTab === "weekly" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-[#171e2e]/80 border border-[#242d40]">
                      <div className="text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-emerald-400" /> Weekly Record
                      </div>
                      <div className="font-mono num-tabular font-bold text-slate-100 mt-1">{me.wins}W / {me.losses}L</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#171e2e]/80 border border-[#242d40]">
                      <div className="text-slate-400">Drawdown Alert</div>
                      <div className="font-mono num-tabular font-bold text-amber-300 mt-1">{me.drawdownAlertPct}% • ₹{Math.round(((Number(me.bpBalance || 11100) * Number(me.drawdownAlertPct || 5)) / 100)).toLocaleString("en-IN")}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#171e2e]/80 border border-[#242d40]">
                      <div className="text-slate-400">Style</div>
                      <div className="font-bold text-emerald-400 mt-1">{me.tradingStyle}</div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-[#171e2e]/80 border border-[#242d40]">
                      <div className="text-slate-400">Monthly Win Rate</div>
                      <div className="font-mono num-tabular font-bold text-slate-100 mt-1">{winRatePct}%</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#171e2e]/80 border border-[#242d40]">
                      <div className="text-slate-400">Best Streak</div>
                      <div className="font-mono num-tabular font-bold text-emerald-400 mt-1">{Math.max(me.streak, me.bestStreak)}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#171e2e]/80 border border-[#242d40]">
                      <div className="text-slate-400">Active Events</div>
                      <div className="font-mono num-tabular font-bold text-emerald-400 mt-1">{activeCompsCount + activeBattlesCount}</div>
                    </div>
                  </div>
                )}
              </div>

              <form onSubmit={handleProfileSave} className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-4">
<div className="mt-3 rounded-xl bg-[#111622] border border-[#242d40] p-3.5 space-y-2" data-bp-bio-card="1">
  <div className="flex items-center justify-between gap-2">
    <span className="text-xs font-semibold text-white">Bio</span>
    <button type="button" onClick={() => { const uid = String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").toUpperCase(); const cur = (() => { try { const m = JSON.parse(localStorage.getItem("bp_user_bios") || "{}"); return String(m?.[uid] || (state as any)?.users?.[uid]?.bio || ""); } catch { return ""; } })(); setProfileBioDraft(cur); setEditingProfileBio((v) => !v); }} className="text-[11px] font-mono text-sky-400 hover:underline">
      {editingProfileBio ? "Cancel" : (() => { const uid = String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").toUpperCase(); let cur = ""; try { const m = JSON.parse(localStorage.getItem("bp_user_bios") || "{}"); cur = String(m?.[uid] || (state as any)?.users?.[uid]?.bio || ""); } catch {} return cur.trim() ? "Edit Bio" : "Add Bio"; })()}
    </button>
  </div>
  {!editingProfileBio ? (() => {
    const uid = String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").toUpperCase();
    const cur = bpGetBio(uid, (state as any)?.users?.[uid]?.bio || "");
    if (!cur.trim()) return null;
    return bpIsAdminBioUser(uid, (state as any)?.users?.[uid]) ? (
      <div className="relative overflow-hidden rounded-xl border border-amber-400/50 bg-gradient-to-br from-amber-500/15 via-[#171c2b] to-emerald-500/15 p-3.5 shadow-[0_0_28px_rgba(251,191,36,0.16)]">
        <p className="text-xs sm:text-[13px] font-medium text-amber-50 whitespace-pre-line break-words leading-relaxed">{cur}</p>
      </div>
    ) : (
      <p className="text-xs text-slate-200 whitespace-pre-line break-words leading-relaxed">{cur}</p>
    );
  })() : (
    <div className="space-y-2">
      <textarea rows={3} maxLength={bpIsAdminBioUser((state as any)?.currentUserId || (state as any)?.activeUserId, me) ? undefined : 300} value={profileBioDraft} onChange={(e) => { const isAdm = bpIsAdminBioUser((state as any)?.currentUserId || (state as any)?.activeUserId, me); setProfileBioDraft(isAdm ? e.target.value : e.target.value.slice(0, 300)); }} placeholder="Apni pasand ka bio likho (max 300 letters)..." className="w-full px-3 py-2 rounded-lg text-xs" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono text-slate-400">{bpIsAdminBioUser((state as any)?.currentUserId || (state as any)?.activeUserId, me) ? `${profileBioDraft.length} chars • Unlimited (Admin)` : `${profileBioDraft.length}/300`}</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setProfileBioDraft(bpIsAdminBioUser((state as any)?.currentUserId || (state as any)?.activeUserId, me) ? "⚡ GALAXY ROOT ADMIN • BHARATPIPS COMMAND\nIndia's cleanest, zero-rigging trading battle arena.\n• KYC Vault & Risk Shield Architect\n• Live Ranks • Fair Rules • Instant Settlements\nChallenge the arena if you can hold drawdown." : "Verified trader @ BharatPips • Risk Shield active • Clean execution.")} className="px-2.5 py-1.5 rounded-lg bg-[#171e2e] border border-[#242d40] text-[11px] text-amber-300 hover:bg-[#1f283d]">Minimal Pro Bio</button>
              
          <button type="button" onClick={async () => { const uid = String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase(); const cleaned = String(profileBioDraft || "").replace(/\r\n/g, "\n").trim(); if (!bpIsAdminBioUser(String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase(), (state as any)?.users?.[String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase()]) && cleaned.length > 300) { notify("Bio 300 letters se zyada nahi ho sakta", "err"); return; } if (typeof bpBlockedBio === "function" && bpBlockedBio(cleaned)) { notify("Bio mein gaali / badword allowed nahi hai", "err"); return; } try { const m = JSON.parse(localStorage.getItem("bp_user_bios") || "{}"); m[String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase()] = cleaned; localStorage.setItem("bp_user_bios", JSON.stringify(m)); window.dispatchEvent(new Event("bp-bio-updated")); } catch {} if ((state as any)?.users?.[String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase()]) (state as any).users[String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase()].bio = cleaned; try { const token = await bpBearer(); const url = process.env.NEXT_PUBLIC_SUPABASE_URL; const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; if (url && anonKey && token) { await fetch(`${url}/rest/v1/profiles?user_id=eq.${encodeURIComponent(String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase())}`, { method: "PATCH", headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${token}`, Prefer: "return=minimal" }, body: JSON.stringify({ bio: cleaned, admin_logo: adminLogoId }) }); } } catch {} notify("Bio save ho gaya", "ok"); setEditingProfileBio(false); }} className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400">Save Bio</button>
        </div>
      </div>
    </div>
  )}
</div>
<div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-400" /> Profile Settings (#{me.userId})
                  </h2>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400 disabled:opacity-60 transition"
                  >
                    {savingProfile ? "Saving..." : "Save Profile"}
                  </button>
                </div>

                <div className="rounded-xl bg-[#171e2e] border border-[#242d40] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5">
                      <TraderAvatarBadge avatarId={profileAvatarInput} size="sm" />
                      <div className="text-slate-100 font-medium">{pickedAvatar.label}</div>
              
                    </div>
                    <button
                      type="button"
                      onClick={() => setAvatarPickerOpen(!avatarPickerOpen)}
                      className="px-2.5 py-1 rounded-lg bg-[#171e2e] border border-[#242d40] text-slate-100 hover:text-slate-100 text-xs"
                    >
                      {avatarPickerOpen ? "Hide" : "Emblems"}
                    </button>
                  </div>

                  {avatarPickerOpen && (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                        {TRADER_AVATARS.map((av) => {
                          const active = profileAvatarInput === av.id;
                          return (
                            <button
                              key={av.id}
                              type="button"
                              onClick={() => setProfileAvatarInput(av.id)}
                              className={`flex flex-col items-center p-1.5 rounded-lg border transition ${
                                active
                                  ? "bg-emerald-500/20 border-[#E5C667] text-slate-100"
                                  : "bg-[#171e2e]/70 border-[#242d40]/90 text-slate-400 hover:border-slate-600"
                              }`}
                            >
                              {av.renderArt("w-9 h-9")}
                              <span className="text-[10px] truncate w-full text-center mt-1">
                                {av.label} <span className="text-slate-400 font-mono num-tabular">{av.tag}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {isAdminCosmeticOwner(me?.userId || (state as any)?.currentUserId, (me as any)?.role) && (
                        <AdminLogoSectionPicker
                          viewerUserId={String(me?.userId || (state as any)?.currentUserId || "BP001")}
                          viewerRole={String((me as any)?.role || "admin")}
                          selectedId={adminLogoId}
                          onSelect={async (id) => {   setAdminLogoId(id);   writeAdminLogoId(id);   try {     const token = typeof bpBearer === 'function' ? await bpBearer() : null;     const url = process.env.NEXT_PUBLIC_SUPABASE_URL;     const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;     const uid = String(me?.userId || (state as any)?.currentUserId || 'BP001').trim().toUpperCase();     if (url && anonKey && token) {       await fetch(`${url}/rest/v1/profiles?user_id=eq.${encodeURIComponent(uid)}`, {         method: 'PATCH',         headers: { 'Content-Type': 'application/json', apikey: anonKey, Authorization: `Bearer ${token}`, Prefer: 'return=minimal' },         body: JSON.stringify({ admin_logo: id }),       });     }   } catch {} }}
                        />
                      )}
                    </>
                  )}

                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="text-slate-100 block mb-1">Nickname</label>
                    <input
                      value={profileNickInput}
                      onChange={(e) => setProfileNickInput(e.target.value)}
                      className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-slate-100 block mb-1">Trading Style</label>
                    <select
                      value={profileStyleInput}
                      onChange={(e) => setProfileStyleInput(e.target.value)}
                      className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-slate-100"
                    >
                      <option value="Intraday">Intraday</option>
                      <option value="Scalper">Scalper</option>
                      <option value="Swing">Swing Trader</option>
                      <option value="Price Action">Price Action</option>
                      <option value="Risk First">Risk First</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-100 block mb-1">Drawdown Alert (%)</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      step="0.5"
                      value={profileDdAlertInput}
                      onChange={(e) => setProfileDdAlertInput(Number(e.target.value))}
                      className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-slate-100 font-mono num-tabular"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-slate-100 block mb-1">Trading Goal</label>
                    <input
                      value={profileGoalInput}
                      onChange={(e) => setProfileGoalInput(e.target.value)}
                      placeholder="Trading Goal"
                      className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-slate-100"
                    />
                  </div>
                  
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-[#171e2e]/70 border border-[#242d40] text-xs">
                  <span className="text-slate-100">Public Report Visibility</span>
                  <button
                    type="button"
                    onClick={() => setProfilePublicReportsInput(!profilePublicReportsInput)}
                    className={`px-3 py-1 rounded-lg font-semibold transition ${
                      profilePublicReportsInput
                        ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl"
                        : "bg-[#111622] text-slate-100 border border-[#242d40]"
                    }`}
                  >
                    {profilePublicReportsInput ? "Public" : "Private"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {tab === "trade" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex rounded-xl bg-[#171e2e] p-1 border border-[#242d40] text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setChartArenaType("competition");
                        const firstComp = myAccounts.find((a) => a.accountType === "competition");
                        if (firstComp) selectTradingAccount(firstComp.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                        chartArenaType === "competition"
                          ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl"
                          : "text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      Competition
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setChartArenaType("battle");
                        const firstBat = myAccounts.find(
                          (a) => a.accountType === "battle" && activeBattleRoomIds.has(a.referenceId)
                        );
                        if (firstBat) selectTradingAccount(firstBat.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                        chartArenaType === "battle"
                          ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl"
                          : "text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      Battle ({activeBattlesCount}/2)
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono num-tabular tabular-nums">
                    <span className="text-slate-100">
                      Balance: <strong className="text-slate-100">{activeAcc ? activeAcc.balance.toFixed(2) : "0.00"}</strong>
                    </span>
                    <span className="text-slate-100">
                      Equity: <strong className="text-amber-300">{activeAcc ? computedEquity.toFixed(2) : "0.00"}</strong>
                    </span>
                    <span className={liveFloatingPnl >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                      Live P&L: {liveFloatingPnl >= 0 ? `+${liveFloatingPnl.toFixed(2)}` : liveFloatingPnl.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-slate-100">Account:</span>
                    {arenaAccounts.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => setTab(chartArenaType === "battle" ? "battles" : "competitions")}
                        className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs"
                      >
                        {chartArenaType === "battle" ? "Join or Start a Battle" : "Join Competition"}
                      </button>
                    ) : (
                      <select
                        value={activeAcc?.id || ""}
                        onChange={(e) => selectTradingAccount(e.target.value)}
                        className="bg-[#171e2e] border border-[#242d40] rounded-lg px-2.5 py-1 text-xs font-mono num-tabular text-slate-100"
                      >
                        {arenaAccounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.id} • {a.title} ({a.status})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {chartArenaType === "battle" && activeAcc?.referenceId && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await leaveBattleRoom(activeAcc.referenceId);
                        notify(res.message, res.ok ? "ok" : "err");
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/35 text-xs font-semibold hover:bg-rose-500/25"
                    >
                      Leave Battle
                    </button>
                  )}
                </div>

                {activeAcc?.status === "Breached" && (
                  <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                    <strong>BREACHED:</strong> {activeAcc.breachReason || "Rule violated"}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {MARKET_SYMBOLS.map((m) => (
                      <button
                        key={m.symbol}
                        type="button"
                        onClick={() => setSelectedSymbol(m.symbol)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono num-tabular transition ${
                          selectedSymbol === m.symbol
                            ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold"
                            : "bg-[#171e2e] text-slate-100 border border-[#242d40]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    {(["1m", "5m", "15m", "1h", "4h", "1d"] as TimeframeKey[]).map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setTimeframe(tf)}
                        className={`px-2 py-1 rounded-md text-xs font-mono num-tabular transition ${
                          timeframe === tf
                            ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold"
                            : "bg-[#171e2e] text-slate-400 hover:text-slate-100"
                        }`}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                </div>

                <LightweightTradingChart
                  candles={candles}
                  slPrice={slInput.trim() ? Number(slInput) : null}
                  tpPrice={tpInput.trim() ? Number(tpInput) : null}
                  onChangeSlTp={(nextSl, nextTp) => {
                    setSlInput(nextSl !== null ? String(nextSl) : "");
                    setTpInput(nextTp !== null ? String(nextTp) : "");
                  }}
                  previewSide={previewSide}
                  previewLots={orderLots}
                  contractSize={activeSymbolSpec.contractSize}
                  openPositions={runningPositions.map((p) => {
                    const spec = MARKET_SYMBOLS.find((m) => m.symbol === p.symbol) || MARKET_SYMBOLS[0];
                    const curPx = p.symbol === selectedSymbol ? liveMarketPrice : p.entryPrice;
                    return {
                      id: p.id,
                      side: p.side,
                      lots: p.lots,
                      entryPrice: p.entryPrice,
                      livePnl: calcPositionPnl(p.side, p.lots, p.entryPrice, curPx, spec.contractSize, p.swapCost),
                    };
                  })}
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-1">
                  <div>
                    <label className="text-slate-400 block mb-1">Lot Size</label>
                    <input
                      type="number"
                      min={0.01}
                      max={50}
                      step={0.01}
                      value={orderLots}
                      onChange={(e) => setOrderLots(Number(e.target.value))}
                      className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Stop Loss (SL)</label>
                    <input
                      type="number"
                      step="any"
                      value={slInput}
                      onChange={(e) => setSlInput(e.target.value)}
                      placeholder="Optional"
                      className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Take Profit (TP)</label>
                    <input
                      type="number"
                      step="any"
                      value={tpInput}
                      onChange={(e) => setTpInput(e.target.value)}
                      placeholder="Optional"
                      className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular text-slate-100"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      type="button"
                      disabled={
                        !activeAcc ||
                        activeAcc.status === "Breached" ||
                        calcRequiredCapitalForLots(orderLots, liveMarketPrice) > (activeAcc?.balance || 0)
                      }
                      onClick={() => { triggerHaptic([12, 20, 12]); handlePlaceOrder("BUY"); }}
                      className="flex-1 py-2 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-bold text-[11px] hover:bg-emerald-400 disabled:opacity-50 leading-tight"
                    >
                      <div>BUY (Ask)</div>
                      <div className="font-mono num-tabular text-[10px]">
                        {askPrice.toFixed(2)}
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={
                        !activeAcc ||
                        activeAcc.status === "Breached" ||
                        calcRequiredCapitalForLots(orderLots, liveMarketPrice) > (activeAcc?.balance || 0)
                      }
                      onClick={() => { triggerHaptic([12, 20, 12]); handlePlaceOrder("SELL"); }}
                      className="flex-1 py-2 px-2 rounded-xl bg-rose-500 text-slate-100 font-bold text-[11px] hover:bg-rose-400 disabled:opacity-50 leading-tight"
                    >
                      <div>SELL (Bid)</div>
                      <div className="font-mono num-tabular text-[10px]">{liveMarketPrice.toFixed(2)}</div>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono num-tabular text-slate-400 pt-1">
                  <span>
                    Required Capital ({orderLots || 0} lot):{" "}
                    <strong className="text-amber-300">
                      {calcRequiredCapitalForLots(orderLots, liveMarketPrice).toFixed(2)}
                    </strong>
                  </span>
                  <span>
                    Swap ({orderLots || 0} lot):{" "}
                    <strong className="text-slate-100">
                      {(Number.isFinite(previewSwapVal) ? previewSwapVal : 0).toFixed(2)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-100">Trade History</h3>
                  <div className="flex rounded-lg bg-[#171e2e] p-0.5 border border-[#242d40] text-xs">
                    <button
                      type="button"
                      onClick={() => setHistoryFilter("running")}
                      className={`px-3 py-1 rounded-md transition ${
                        historyFilter === "running" ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold" : "text-slate-400"
                      }`}
                    >
                      Running ({runningPositions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryFilter("closed")}
                      className={`px-3 py-1 rounded-md transition ${
                        historyFilter === "closed" ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold" : "text-slate-400"
                      }`}
                    >
                      Closed ({closedPositions.length})
                    </button>
                  </div>
                </div>

                {historyFilter === "running" ? (
                  runningPositions.length === 0 ? (
                    <div className="text-xs text-slate-400">No running positions.</div>
                  ) : (
                    <div className="space-y-2">
                      {runningPositions.map((p) => {
                        const spec = MARKET_SYMBOLS.find((m) => m.symbol === p.symbol) || MARKET_SYMBOLS[0];
                        const curPx = p.symbol === selectedSymbol ? liveMarketPrice : p.entryPrice;
                        const pnlVal = calcPositionPnl(p.side, p.lots, p.entryPrice, curPx, spec.contractSize, p.swapCost);
                        return (
                          <div
                            key={p.id}
                            className="p-3 rounded-xl bg-[#171e2e]/90 border border-[#242d40] flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <span className={`font-mono num-tabular font-bold ${p.side === "BUY" ? "text-emerald-400" : "text-rose-400"}`}>
                                {p.side}
                              </span>{" "}
                              <strong className="font-mono num-tabular">{p.lots} lot {p.symbol}</strong> @{" "}
                              <span className="font-mono num-tabular">{p.entryPrice}</span> • Swap:{" "}
                              <span className="font-mono num-tabular">{p.swapCost}</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className={`font-mono num-tabular font-bold tabular-nums ${pnlVal >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                {pnlVal >= 0 ? `+${pnlVal.toFixed(2)}` : pnlVal.toFixed(2)}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await closeTradePosition(p.id, curPx, "Closed by Trader");
                                  notify(res.message);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#111622] border border-slate-600 text-slate-100 hover:bg-slate-700"
                              >
                                Close
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : closedPositions.length === 0 ? (
                  <div className="text-xs text-slate-400">No closed trades.</div>
                ) : (
                  <div className="space-y-2">
                    {closedPositions.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl bg-[#171e2e]/90 border border-[#242d40] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className={`font-mono num-tabular font-bold ${p.side === "BUY" ? "text-emerald-400" : "text-rose-400"}`}>
                            {p.side}
                          </span>{" "}
                          <strong className="font-mono num-tabular">{p.lots} lot {p.symbol}</strong> • Entry{" "}
                          <span className="font-mono num-tabular">{p.entryPrice}</span> → Exit{" "}
                          <span className="font-mono num-tabular">{p.closePrice ?? p.entryPrice}</span>
                          {p.closeReason && <span className="text-slate-400 ml-1.5">({p.closeReason})</span>}
                        </div>
                        <span className={`font-mono num-tabular font-bold tabular-nums ${p.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {p.pnl >= 0 ? `+${p.pnl.toFixed(2)}` : p.pnl.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "competitions" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-100 tracking-tight select-none">
                    Competitions
                  </h1>
                  <p className="text-xs text-slate-400 mt-1 select-none">
                    Entry {state.competitions[0]?.entryType === "Paid" ? `${Math.max(100, state.competitions[0]?.entryBp || 100)} BP` : "100 BP"}
                  </p>
                </div>
                <span className="text-xs font-mono text-amber-400 bg-[#171e2e] border border-[#242d40] px-3 py-2 rounded-lg select-none">
                  {me.bpBalance.toLocaleString()} BP
                </span>
              </div>

              {state.competitions.length === 0 ? (
                <div className="rounded-xl bg-[#11161F] border border-[#242d40] p-6 text-center space-y-3">
                  <p className="text-sm text-slate-100 select-none">No active competitions right now.</p>
                  <button
                    type="button"
                    onClick={() => setTab("battles")}
                    className="min-h-12 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-sm hover:bg-emerald-400"
                  >
                    Go to Battles
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {state.competitions.filter((comp) => !hiddenCompIds.includes(comp.id) && String(comp.status) !== "Closed").map((comp) => {
                    const joined = comp.joinedIds.includes(me.userId);
                    const waitlisted = comp.waitlistIds.includes(me.userId);
                    const myAcc = state.tradingAccounts.find(
                      (a) => a.referenceId === comp.id && a.userId === me.userId
                    );
                    const feeDisplay = comp.entryType === "Paid" ? Math.max(100, comp.entryBp) : 100;

                    return (
                      <div
                        key={comp.id}
                        className="rounded-xl bg-[#11161F] border border-[#242d40] p-4 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono text-slate-400 select-none">
                              {comp.id}
                            </span>
                            <span className="text-xs font-medium text-amber-400 bg-[#171e2e] border border-[#242d40] px-2.5 py-1 rounded-md select-none">
                              {comp.status}
                            </span>
                          </div>

                          <h2 className="text-base font-semibold text-slate-100 select-none">
                            {comp.title}
                          </h2>

                          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                            <div className="rounded-lg bg-[#0B0F15] border border-[#242d40]/80 p-2.5">
                              <div className="text-slate-400 select-none">Entry</div>
                              <div className="font-mono font-semibold text-slate-100 mt-0.5 select-none">
                                {feeDisplay} BP
                              </div>
                            </div>
                            <div className="rounded-lg bg-[#0B0F15] border border-[#242d40]/80 p-2.5">
                              <div className="text-slate-400 select-none">Prize</div>
                              <div className="font-mono font-semibold text-amber-400 mt-0.5 select-none">
                                {comp.prizePoolBp.toLocaleString()} BP
                              </div>
                            </div>
                            <div className="rounded-lg bg-[#0B0F15] border border-[#242d40]/80 p-2.5">
                              <div className="text-slate-400 select-none">Seats</div>
                              <div className="font-mono font-semibold text-slate-100 mt-0.5 select-none">
                                {comp.joinedIds.length}/{comp.maxEntries}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-xs text-slate-400 font-mono pt-1 select-none">
                            {(() => {
                              const rawRules = ((comp as { rules?: Record<string, unknown>; rules_json?: Record<string, unknown> }).rules ?? (comp as { rules_json?: Record<string, unknown> }).rules_json ?? {}) as Record<string, unknown>;
                              const normalizedRules: CompetitionRulesMap = ("dailyDrawdown" in rawRules || "maxTotalDrawdown" in rawRules || "profitTarget" in rawRules)
                                ? (rawRules as CompetitionRulesMap)
                                : {
                                    ...(typeof rawRules.maxDailyDrawdownPct === "number" ? { dailyDrawdown: { enabled: true, pct: rawRules.maxDailyDrawdownPct } } : {}),
                                    ...(typeof rawRules.maxTotalDrawdownPct === "number" ? { maxTotalDrawdown: { enabled: true, pct: rawRules.maxTotalDrawdownPct } } : {}),
                                  };
                              const activeRules = getActiveRuleLabels(normalizedRules);
                              return activeRules.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 text-[11px] font-mono text-slate-300">
                                  {activeRules.map((rule) => (
                                    <span key={rule} className="px-2 py-0.5 rounded bg-[#171e2e] border border-[#242d40]">{rule}</span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">No rules active</span>
                              );
                            })()}
                          </div>

                          {myAcc?.status === "Breached" && (
                            <div className="rounded-lg bg-[#171e2e] border border-amber-500/40 p-2.5 text-xs text-amber-300 select-none">
                              {myAcc.breachReason || "Account breached"}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          {joined && myAcc ? (
                            <button
                              type="button"
                              onClick={() => {
                                setChartArenaType("competition");
                                selectTradingAccount(myAcc.id);
                                setTab("trade");
                              }}
                              className="w-full min-h-12 px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-sm hover:bg-emerald-400"
                            >
                              Open Chart
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={joined || waitlisted}
                              onClick={async () => {
                                const res = await joinCompetition(comp.id);
                                notify(res.message, res.ok ? "ok" : "err");
                              }}
                              className={`w-full min-h-12 px-4 py-3 rounded-xl font-semibold text-sm ${
                                waitlisted
                                  ? "bg-[#111622] text-amber-400 border border-[#242d40]"
                                  : "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl hover:bg-emerald-400"
                              }`}
                            >
                              {waitlisted ? "Waitlisted" : `Join (${feeDisplay} BP)`}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "battles" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <Search className="w-4 h-4 text-emerald-400" /> Search Player
                  </h3>
                  <input
                    value={playerSearchQuery}
                    onChange={(e) => setPlayerSearchQuery(e.target.value)}
                    placeholder="Search ID (#BP002) or Name"
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-xs text-slate-100"
                  />

                  {searchTrimmed && (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {matchedPlayers.length === 0 ? (
                        <div className="text-xs text-slate-400">No player found.</div>
                      ) : (
                        matchedPlayers.map((u) => {
                          const isFriend = state.friends.includes(u.userId);
                          const isSent = state.outgoingRequests.includes(u.userId);
                          return (
                            <div
                              key={u.userId}
                              className="p-2.5 rounded-xl bg-[#171e2e]/90 border border-[#242d40] flex items-center justify-between gap-2 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => setInspectedUserId(u.userId)}
                                className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                              >
                                <TraderAvatarBadge avatarId={u.avatarId} size="sm" />
                                <div className="truncate">
                                  <div className="font-semibold text-slate-100 truncate">{u.nickname}</div>
                                  <div className="text-[11px] font-mono num-tabular text-emerald-400">#{u.userId}</div>
                                </div>
                              </button>

                              {isFriend ? (
                                <span className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-[11px]">
                                  Friend
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isSent}
                                  onClick={async () => {
                                    const res = await sendFriendRequest(u.userId);
                                    notify(res.message, res.ok ? "ok" : "err");
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-[11px] inline-flex items-center gap-1 disabled:opacity-60 shrink-0"
                                >
                                  <UserPlus className="w-3 h-3" />
                                  <span>{isSent ? "Sent" : "Request"}</span>
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-100 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-amber-400" /> Requests
                    </span>
                    <span className="text-xs font-mono num-tabular text-amber-300">{state.incomingRequests.length}</span>
                  </h3>

                  {state.incomingRequests.length === 0 ? (
                    <div className="text-xs text-slate-400">No incoming requests.</div>
                  ) : (
                    <div className="space-y-2">
                      {state.incomingRequests.map((reqId) => {
                        const reqUser = state.users[reqId];
                        return (
                          <div
                            key={reqId}
                            className="p-2.5 rounded-xl bg-[#171e2e] border border-[#242d40] flex items-center justify-between gap-2 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => setInspectedUserId(reqId)}
                              className="flex items-center gap-2 text-left min-w-0 flex-1"
                            >
                              <TraderAvatarBadge avatarId={reqUser?.avatarId} size="sm" />
                              <div className="truncate">
                                <div className="font-semibold text-slate-100 truncate">{reqUser?.nickname || reqId}</div>
                                <div className="text-[11px] font-mono num-tabular text-slate-400">#{reqId}</div>
                              </div>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await acceptFriendRequest(reqId);
                                  notify(res.message, res.ok ? "ok" : "err");
                                }}
                                className="px-2 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-[11px]"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await rejectFriendRequest(reqId);
                                  notify(res.message, res.ok ? "ok" : "err");
                                }}
                                className="px-2 py-1 rounded-md bg-[#111622] text-rose-300 border border-[#242d40] text-[11px]"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-100 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-400" /> Friends List
                    </span>
                    <span className="text-xs font-mono num-tabular text-emerald-400">{state.friends.length}</span>
                  </h3>

                  {state.friends.length === 0 ? (
                    <div className="text-xs text-slate-400">No friends yet.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {state.friends.map((fid) => {
                        const fUser = state.users[fid];
                        return (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => setInspectedUserId(fid)}
                            className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#171e2e] border border-[#242d40] hover:border-[#00b386]/40 text-xs text-left transition"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <TraderAvatarBadge avatarId={fUser?.avatarId} size="sm" />
                              <span className="truncate">
                                <span className="font-semibold text-slate-100 block truncate">{fUser?.nickname || fid}</span>
                                <span className="text-[11px] font-mono num-tabular text-slate-400">#{fid}</span>
                              </span>
                            </span>
                            <span className="text-[11px] text-emerald-400 shrink-0">Inspect</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 space-y-4">
                <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-sm font-bold text-slate-100">Create Battle Room</h3>
                    <span className="text-xs font-mono num-tabular text-slate-400">Active: {activeBattlesCount}/2</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <input
                      value={battleTitle}
                      onChange={(e) => setBattleTitle(e.target.value)}
                      placeholder="Battle Title"
                      className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2"
                    />
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Duration (Hours)</label>
                      <input
                        type="number"
                        min={1}
                        max={168}
                        value={battleDurationHours}
                        onChange={(e) =>
                          setBattleDurationHours(Math.max(1, Math.min(168, Number(e.target.value) || 1)))
                        }
                        className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Capital (BP)</label>
                      <input
                        type="number"
                        min={100}
                        step={100}
                        value={battleCap}
                        onChange={(e) => setBattleCap(Number(e.target.value))}
                        className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={creatingRoom}
                    onClick={async () => {
                      if (creatingRoom) return;
                      setCreatingRoom(true);
                      const res = await createPrivateBattle(
                        battleTitle,
                        battleCap,
                        battleDurationHours,
                        state.friends
                      );
                      setCreatingRoom(false);
                      notify(res.message, res.ok ? "ok" : "err");
                    }}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {creatingRoom ? "Creating..." : "Create Room (100 BP)"}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex rounded-xl bg-[#171e2e] p-1 border border-[#242d40] text-xs">
                    <button
                      type="button"
                      onClick={() => setBattleViewTab("active")}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                        battleViewTab === "active"
                          ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl"
                          : "text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      Active ({state.battles.filter((r) => r.status === "Waiting" || r.status === "Live").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBattleViewTab("history")}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                        battleViewTab === "history"
                          ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl"
                          : "text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      History
                    </button>
                  </div>
                </div>

                {battleViewTab === "active" ? (
                  state.battles.filter((r) => r.status === "Waiting" || r.status === "Live").length === 0 ? (
                    <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 text-xs text-slate-400">
                      No active or waiting battle rooms.
                    </div>
                  ) : (
                    state.battles
                      .filter((r) => r.status === "Waiting" || r.status === "Live")
                      .map((room) => {
                        const isHost = room.hostUserId === me.userId;
                        const isMember = room.players.some((p) => p.userId === me.userId);
                        const isInvited = room.invitedIds.includes(me.userId);
                        const roomMessages = state.battleChats[room.roomId] || [];
                        const inviteVal = roomInviteInputs[room.roomId] || "";
                        const chatVal = roomChatInputs[room.roomId] || "";
                        const sortedPlayers = [...room.players].sort((a, b) => b.pnlPct - a.pnlPct);
                        const myBattleAcc = myAccounts.find(
                          (a) => a.accountType === "battle" && a.referenceId === room.roomId
                        );

                        return (
                          <div key={room.roomId} className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                            <div className="flex items-start justify-between flex-wrap gap-2">
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-mono num-tabular font-bold text-emerald-400">{room.roomId}</span>
                                  <span
                                    className={`text-[11px] px-2 py-0.5 rounded-full border ${
                                      room.status === "Live"
                                        ? "bg-emerald-500/15 text-emerald-400 border-[#00b386]/30"
                                        : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                    }`}
                                  >
                                    {room.status}
                                  </span>
                                  <span className="text-[11px] font-mono num-tabular text-slate-400">
                                    {room.players.length}/{room.maxPlayers} Slots • {room.durationLabel}
                                  </span>
                                </div>
                                <h4 className="text-sm font-bold text-slate-100 mt-0.5">{room.title}</h4>
                              </div>

                              <div className="flex items-center gap-1.5 flex-wrap">
                                {isInvited && room.status === "Waiting" && (
                                  <button
                                    type="button"
                                    disabled={busyRoomId === room.roomId}
                                    onClick={async () => {
                                      setBusyRoomId(room.roomId);
                                      const res = await acceptBattleInvite(room.roomId);
                                      setBusyRoomId(null);
                                      notify(res.message, res.ok ? "ok" : "err");
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs"
                                  >
                                    Accept Invite
                                  </button>
                                )}

                                {isHost && room.status === "Waiting" && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyRoomId === room.roomId}
                                      onClick={async () => {
                                        setBusyRoomId(room.roomId);
                                        const res = await expandBattleSlots(room.roomId);
                                        setBusyRoomId(null);
                                        notify(res.message, res.ok ? "ok" : "err");
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/35 font-semibold text-xs"
                                    >
                                      +5 Slots (100 BP)
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyRoomId === room.roomId}
                                      onClick={async () => {
                                        setBusyRoomId(room.roomId);
                                        const res = await startBattleRoom(room.roomId);
                                        setBusyRoomId(null);
                                        notify(res.message, res.ok ? "ok" : "err");
                                      }}
                                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs"
                                    >
                                      Start
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyRoomId === room.roomId}
                                      onClick={async () => {
                                        setBusyRoomId(room.roomId);
                                        const res = await closeBattleRoom(room.roomId);
                                        setBusyRoomId(null);
                                        notify(res.message, res.ok ? "ok" : "err");
                                      }}
                                      className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold text-xs hover:bg-rose-500/30"
                                    >
                                      Close
                                    </button>
                                  </>
                                )}

                                {isMember && room.status === "Live" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setChartArenaType("battle");
                                      if (myBattleAcc) selectTradingAccount(myBattleAcc.id);
                                      setTab("trade");
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs"
                                  >
                                    Trade
                                  </button>
                                )}

                                {isMember && !isHost && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const res = await leaveBattleRoom(room.roomId);
                                      notify(res.message, res.ok ? "ok" : "err");
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#111622] text-rose-300 border border-[#242d40] font-semibold text-xs"
                                  >
                                    Leave
                                  </button>
                                )}

                                {isHost && room.status === "Live" && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmEndRoomId(room.roomId)}
                                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold text-xs"
                                  >
                                    End
                                  </button>
                                )}
                              </div>
                            </div>

                            {isHost && room.status === "Waiting" && (
                              <div className="flex gap-2 text-xs">
                                <input
                                  value={inviteVal}
                                  onChange={(e) =>
                                    setRoomInviteInputs((prev) => ({ ...prev, [room.roomId]: e.target.value }))
                                  }
                                  placeholder="Invite Player ID (e.g. BP002)"
                                  className="flex-1 bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-1.5 font-mono num-tabular text-slate-100"
                                />
                                <button
                                  type="button"
                                  disabled={busyRoomId === room.roomId}
                                  onClick={async () => {
                                    setBusyRoomId(room.roomId);
                                    const res = await inviteToBattleRoom(room.roomId, inviteVal);
                                    setBusyRoomId(null);
                                    if (res.ok) {
                                      setRoomInviteInputs((prev) => ({ ...prev, [room.roomId]: "" }));
                                    }
                                    notify(res.message, res.ok ? "ok" : "err");
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-[#111622] border border-slate-600 text-emerald-400 font-semibold"
                                >
                                  Invite
                                </button>
                              </div>
                            )}

                            {room.invitedIds.length > 0 && room.status === "Waiting" && (
                              <div className="text-[11px] text-slate-400 font-mono num-tabular">
                                Pending Invites: {room.invitedIds.map((id) => `#${id}`).join(", ")}
                              </div>
                            )}

                            <div className="space-y-1.5">
                              {sortedPlayers.map((p) => (
                                <div
                                  key={p.userId}
                                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#171e2e]/90 border border-[#242d40] text-xs"
                                >
                                  <button
                                    type="button"
                                    onClick={() => setInspectedUserId(p.userId)}
                                    className="flex items-center gap-2 text-left"
                                  >
                                    <TraderAvatarBadge avatarId={state.users[p.userId]?.avatarId} size="sm" />
                                    <span>
                                      <strong className="font-mono num-tabular">{p.userId}</strong> ({p.nickname})
                                    </span>
                                  </button>
                                  <span className={`font-mono num-tabular font-bold tabular-nums ${p.pnlPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                    {p.pnlPct >= 0 ? `+${p.pnlPct}%` : `${p.pnlPct}%`}
                                  </span>
                                </div>
                              ))}
                            </div>

                            {(isMember || isHost) && (
                              <div className="pt-2 border-t border-[#242d40]/80 space-y-2">
                                <div className="text-[11px] font-semibold text-slate-100">Room Chat</div>
                                <div className="space-y-1.5 max-h-36 overflow-y-auto p-2.5 rounded-xl bg-[#171e2e] border border-[#242d40] text-xs">
                                  {roomMessages.length === 0 ? (
                                    <div className="text-slate-400">No messages in room.</div>
                                  ) : (
                                    roomMessages.map((cm) => (
                                      <div key={cm.id} className="text-xs">
                                        <span className="font-mono num-tabular text-emerald-400">{cm.senderNick}:</span>{" "}
                                        <span className="text-slate-100">{cm.text}</span>{" "}
                                        <span className="text-[10px] text-slate-400">{cm.timestamp}</span>
                                      </div>
                                    ))
                                  )}
                                </div>

                                <div className="flex gap-2 text-xs">
                                  <input
                                    value={chatVal}
                                    onChange={(e) =>
                                      setRoomChatInputs((prev) => ({ ...prev, [room.roomId]: e.target.value }))
                                    }
                                    placeholder="Room message..."
                                    className="flex-1 bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-1.5 text-slate-100"
                                  />
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const res = await sendBattleChatMessage(room.roomId, chatVal);
                                      if (!res.ok && res.error) notify(res.error, "err");
                                      else setRoomChatInputs((prev) => ({ ...prev, [room.roomId]: "" }));
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold inline-flex items-center gap-1"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    <span>Send</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                  )
                ) : (
                  (() => {
                    const myHistory = state.battles
                      .filter(
                        (r) =>
                          (r.status === "Ended" || r.status === "Closed") &&
                          (r.hostUserId === me.userId || r.players.some((p) => p.userId === me.userId))
                      )
                      .slice(0, 10);

                    if (myHistory.length === 0) {
                      return (
                        <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 text-xs text-slate-400">
                          No battle history yet.
                        </div>
                      );
                    }

                    return myHistory.map((room) => (
                      <div key={room.roomId} className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-2.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <h4 className="text-sm font-bold text-slate-100">{room.title}</h4>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#171e2e] border border-[#242d40] text-slate-100">
                            {room.status}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {room.players.map((p) => (
                            <div
                              key={p.userId}
                              className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#171e2e]/90 border border-[#242d40] text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => setInspectedUserId(p.userId)}
                                className="flex items-center gap-2 text-left"
                              >
                                <TraderAvatarBadge avatarId={state.users[p.userId]?.avatarId} size="sm" />
                                <span>
                                  <strong className="font-mono num-tabular">{p.userId}</strong> ({p.nickname})
                                </span>
                              </button>
                              <span
                                className={`font-mono num-tabular font-bold tabular-nums ${
                                  p.pnlPct >= 0 ? "text-emerald-400" : "text-rose-400"
                                }`}
                              >
                                {p.pnlPct >= 0 ? `+${p.pnlPct}%` : `${p.pnlPct}%`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ));
                  })()
                )}
              </div>
            </div>
          )}

          {tab === "wallet" && (
            <>
<div className="mb-4">
  <WalletTopupPayU userId={String(me?.userId || (state as any)?.currentUserId || "BP001")} email={(me as any)?.email} firstname={(me as any)?.name || (me as any)?.nickname} />
</div>
<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <form onSubmit={handleTopup} className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-3">
                <h2 className="text-base font-bold text-slate-100">Wallet Topup</h2>
                <div>
                  <label className="text-xs text-slate-100 block mb-1">Amount (INR ₹)</label>
                  <input
                    type="number"
                    min={50}
                    value={topupInr}
                    onChange={(e) => setTopupInr(e.target.value)}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-xs text-slate-100 font-mono num-tabular"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-100 block mb-1">Coupon Code</label>
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-xs text-slate-100 uppercase font-mono num-tabular"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400"
                >
                  Topup BP
                </button>
              </form>

              <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-100">Ledger ({me.userId})</h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {(state.walletLedger[me.userId] || []).length === 0 ? (
                    <div className="text-xs text-slate-400">No transactions.</div>
                  ) : (
                    (state.walletLedger[me.userId] || []).map((tx) => (
                      <div key={tx.id} className="p-3 rounded-xl bg-[#171e2e]/90 border border-[#242d40] text-xs flex justify-between">
                        <div>
                          <div className="font-semibold text-slate-100">{tx.note}</div>
                          <div className="text-[11px] text-slate-400">{tx.timestamp}</div>
                        </div>
                        <div className={`font-mono num-tabular font-bold tabular-nums ${tx.amountBp >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {tx.amountBp >= 0 ? `+${tx.amountBp} BP` : `${tx.amountBp} BP`}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
</>
          )}

          {tab === "rules" && (
            <div className="max-w-4xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-white tracking-tight select-none">
                    Rules & Policy
                  </h1>
                  <p className="text-xs text-slate-400 mt-0.5 select-none">
                    {rulesLang === "en"
                      ? "Key limits at a glance. Expand any section to read full terms."
                      : "Zaroori limits ek nazar mein. Poori detail ke liye kisi bhi rule par tap karein."}
                  </p>
                </div>

                <div className="inline-flex rounded-lg bg-[#111622] border border-[#242d40] p-1">
                  <button
                    type="button"
                    onClick={() => setRulesLang("en")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                      rulesLang === "en"
                        ? "bg-emerald-500 text-slate-950 font-semibold"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setRulesLang("hi")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                      rulesLang === "hi"
                        ? "bg-emerald-500 text-slate-950 font-semibold"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    Hinglish
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#111622] border border-[#242d40] px-4 py-3">
                  <div className="text-[11px] text-slate-400 select-none">Max Active Battles</div>
                  <div className="text-sm font-mono font-semibold text-white mt-1 select-none">2</div>
                </div>
                <div className="rounded-xl bg-[#111622] border border-[#242d40] px-4 py-3">
                  <div className="text-[11px] text-slate-400 select-none">Room Size</div>
                  <div className="text-sm font-mono font-semibold text-white mt-1 select-none">2–10</div>
                </div>
                <div className="rounded-xl bg-[#111622] border border-[#242d40] px-4 py-3">
                  <div className="text-[11px] text-slate-400 select-none">Support Cap</div>
                  <div className="text-sm font-mono font-semibold text-amber-400 mt-1 select-none">10 / 4h</div>
                </div>
                <div className="rounded-xl bg-[#111622] border border-[#242d40] px-4 py-3">
                  <div className="text-[11px] text-slate-400 select-none">Refunds</div>
                  <div className="text-sm font-semibold text-emerald-400 mt-1 select-none">
                    {rulesLang === "en" ? "Auto on Cancel" : "Cancel par Auto"}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#111622] border border-[#242d40] divide-y divide-[#242d40]">
                {[
                  {
                    id: "01",
                    titleEn: "Platform Nature & Risk Disclosure",
                    titleHi: "Platform & Risk Disclosure",
                    itemsEn: [
                      "1.1 Skill & Simulation Platform: BharatPips uses virtual trading accounts and BP for competitions and private battles.",
                      "1.2 No Brokerage or Advice: BharatPips is not a broker, exchange, or investment advisor and guarantees no profit.",
                      "1.3 Market Risk: Virtual trades follow live or simulated prices; participation does not guarantee rewards.",
                    ],
                    itemsHi: [
                      "1.1 Skill & Simulation: BharatPips competitions aur battles ke liye virtual accounts aur BP use karta hai.",
                      "1.2 No Advice: Yeh koi broker ya advisory nahi hai aur kisi profit ki guarantee nahi deta.",
                      "1.3 Risk: Price movement mein risk rehta hai; join karne se reward pakka nahi hota.",
                    ],
                  },
                  {
                    id: "02",
                    titleEn: "Account, Eligibility & KYC Policy",
                    titleHi: "Account & KYC Policy",
                    itemsEn: [
                      "2.1 One Account Per Person: Only one account (#BP001) is allowed per user; duplicates are prohibited.",
                      "2.2 Mandatory KYC: Accurate Aadhaar, PAN, and Email verification are required for top-ups, paid entries, and payouts.",
                      "2.3 Locked Details: Verified Email and KYC identity stay locked; mismatches can block payouts or ban the account.",
                      "2.4 Account Security: Users are responsible for all actions taken on their account.",
                    ],
                    itemsHi: [
                      "2.1 Single Account: Har user ka sirf ek account (#BP001) allowed hai; fake/duplicate IDs mana hain.",
                      "2.2 KYC Zaroori: Top-up, paid entry aur payout ke liye asli Aadhaar, PAN aur Email verify hona chahiye.",
                      "2.3 Locked Details: Verify hone ke baad Email aur KYC lock rehti hain; mismatch par payout ruk sakta hai.",
                      "2.4 Security: Account ki har activity ki zimmedari user ki hogi.",
                    ],
                  },
                  {
                    id: "03",
                    titleEn: "BP Coins, Top-Up & Refund Policy",
                    titleHi: "BP Wallet & Refund Policy",
                    itemsEn: [
                      "3.1 BP Usage: BP is used for paid competition entries, creating private battle rooms, or adding slots.",
                      "3.2 Top-Ups & Coupons: BP credits post after verification; coupons follow expiry, limits, and eligibility.",
                      "3.3 Non-Refundable Actions: Battle room/slot BP (100 BP) and completed or breached competition entries are non-refundable.",
                      "3.4 Automatic Refunds: If a competition is cancelled before start due to low entries, entry BP is refunded once.",
                    ],
                    itemsHi: [
                      "3.1 BP Use: Paid competition entry, battle room aur slots ke liye BP lagte hain.",
                      "3.2 Top-Up & Coupons: Payment verify hone ke baad BP milte hain; coupons par expiry aur limit lagti hai.",
                      "3.3 Non-Refundable: Battle room/slot BP (100 BP) aur completed/breached entry refund nahi hoti.",
                      "3.4 Auto Refund: Start se pehle competition cancel ho toh entry BP ek baar auto-refund hoti hai.",
                    ],
                  },
                  {
                    id: "04",
                    titleEn: "Competition Rules & Drawdown Breach",
                    titleHi: "Competition & Breach Rules",
                    itemsEn: [
                      "4.1 Pre-Join Visibility: Entry fee or pass rule, prize pool, seats, schedule, and limits are shown before joining.",
                      "4.2 Lifecycle: Open / Upcoming, Active / Live, Freeze Window, and Completed or Cancelled.",
                      "4.3 Seats & Waitlist: Full competitions route extra users to the waitlist for promotion if seats open.",
                      "4.4 Breach Rules: Crossing daily or total drawdown marks the account Breached, closes open trades, and blocks trading.",
                      "4.5 Ranking & Tie-Breaker: Ranked by % P&L per competition; ties use consistency, lower drawdown, or earlier qualification.",
                    ],
                    itemsHi: [
                      "4.1 Pre-Join Info: Fee/pass, prize pool, seats aur drawdown limits join se pehle dikhte hain.",
                      "4.2 Stages: Open, Active, Freeze Window aur Completed/Cancelled order mein chalte hain.",
                      "4.3 Waitlist: Seats full hone par users waitlist mein jaate hain.",
                      "4.4 Breach: Daily ya total drawdown cross hone par account Breached hota hai aur trades close ho jaate hain.",
                      "4.5 Ranking: Har competition ki rank % P&L se banti hai; tie par consistency/drawdown dekha jata hai.",
                    ],
                  },
                  {
                    id: "05",
                    titleEn: "Private Battle Rules (Friends Room)",
                    titleHi: "Private Battle Rules",
                    itemsEn: [
                      "5.1 Capacity: Friends can join rooms of 2 to 10 participants (base 5 slots, expandable via BP).",
                      "5.2 Active Cap: Maximum 2 active or waiting battles at a time; leave or finish one to join a third.",
                      "5.3 Equal Terms: All players start with the same capital, duration (1–168h), and rules.",
                      "5.4 Privacy: Only % P&L and rank are visible to others; balances and open trades stay hidden.",
                      "5.5 Host Inactivity: Pre-start host offline for 30 minutes may close the room.",
                      "5.6 Winner: Highest eligible % P&L without rule breach wins at timer end.",
                    ],
                    itemsHi: [
                      "5.1 Room Size: 2 se 10 players ka room ban sakta hai (base 5 slots, BP se expand).",
                      "5.2 2-Battle Limit: Ek waqt mein max 2 active/waiting battles allowed hain.",
                      "5.3 Same Rules: Sabko same capital, time (1–168h) aur rules milte hain.",
                      "5.4 Privacy: Room mein sirf % P&L aur rank dikhti hai; balance/trades hidden rehte hain.",
                      "5.5 Host Offline: Start se pehle host 30 min offline rahe toh room close ho sakta hai.",
                      "5.6 Winner: Time khatam hone par bina breach ke highest % P&L wala jeetta hai.",
                    ],
                  },
                  {
                    id: "06",
                    titleEn: "Trading & Execution Rules",
                    titleHi: "Trading & Execution",
                    itemsEn: [
                      "6.1 Account Gate: Trades require an active Competition or Battle trading account.",
                      "6.2 Balance vs. Equity: Balance updates on close; Equity moves live with open trades.",
                      "6.3 SL / TP & Swaps: Risk levels and overnight swaps follow instrument rules.",
                      "6.4 Server Validation: Margins, limits, SL/TP triggers, and breaches are enforced server-side.",
                    ],
                    itemsHi: [
                      "6.1 Account: Trade ke liye active Competition ya Battle account zaroori hai.",
                      "6.2 Balance vs Equity: Close par Balance aur live trade se Equity badalti hai.",
                      "6.3 SL/TP & Swap: Stop loss, take profit aur swap instrument rules par chalte hain.",
                      "6.4 Server Check: Limits, SL/TP aur breach server par validate hote hain.",
                    ],
                  },
                  {
                    id: "07",
                    titleEn: "Fair Play & Anti-Abuse Policy",
                    titleHi: "Fair Play & Anti-Abuse",
                    itemsEn: [
                      "7.1 Prohibited Conduct: Exploits, feed abuse, bots, wash trading, and collusion are forbidden.",
                      "7.2 Penalties: Violations can cause trade reversal, disqualification, BP forfeiture, or permanent ban.",
                    ],
                    itemsHi: [
                      "7.1 Mana Hai: Bug exploit, feed abuse, bots ya collusion strictly prohibited hain.",
                      "7.2 Action: Violation par trade cancel, disqualification, BP forfeiture ya ban ho sakta hai.",
                    ],
                  },
                  {
                    id: "08",
                    titleEn: "Support & Dispute Policy",
                    titleHi: "Support & Disputes",
                    itemsEn: [
                      "8.1 Support Chat: Report issues directly inside the in-app Support thread.",
                      "8.2 Rate Limit: Client messages are capped at 10 per 4 hours.",
                      "8.3 Final Record: Server logs and locked rule snapshots govern dispute resolution.",
                    ],
                    itemsHi: [
                      "8.1 Support: App ke andar Support chat se issue raise karein.",
                      "8.2 Limit: 4 ghante mein max 10 messages bheje ja sakte hain.",
                      "8.3 Final Decision: Dispute mein server logs aur rule snapshots final maane jayenge.",
                    ],
                  },
                ].map((sec) => {
                  const isOpen = openRuleSec === sec.id;
                  const items = rulesLang === "en" ? sec.itemsEn : sec.itemsHi;
                  return (
                    <div key={sec.id}>
                      <button
                        type="button"
                        onClick={() => setOpenRuleSec(isOpen ? "" : sec.id)}
                        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#161d2d]"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-amber-400">{sec.id}</span>
        <span data-bp-gender-badge className="inline-flex items-center gap-1 ml-1.5 align-middle">
          {(() => {
            const _id = String(((state as any)?.currentUserId || (state as any)?.activeUserId || Object.keys((state as any)?.users || {})[0] || "BP001")).trim().toUpperCase();
            const _u: any = (state as any)?.users?.[_id] || {};
            const _cur = String(_u?.gender || (typeof bpLoadGenderLocal === "function" ? bpLoadGenderLocal(_id) : "") || "").toLowerCase();
            const _sym = bpGenderSymbol(_cur);
            const saveG = async (nextG: "male" | "female") => {
              const val = _cur === nextG ? "" : nextG;
              if ((state as any)?.users?.[_id]) (state as any).users[_id].gender = val;
              bpSaveGenderLocal(_id, val);
              setBioHydrateTick((t) => t + 1);
              try {
                const token = await bpBearer();
                const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
                const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
                if (url && anonKey && token) {
                  await fetch(`${url}/rest/v1/profiles?user_id=eq.${encodeURIComponent(_id)}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${token}`, Prefer: "return=minimal" },
                    body: JSON.stringify({ gender: val || null }),
                  });
                }
              } catch {}
            };
            return (
              <>
                {_sym ? (
                  <span
                    title={_cur === "male" ? "Male" : "Female"}
                    className={`inline-flex items-center justify-center h-6 w-6 rounded-md border text-xs font-bold ${_cur === "male" ? "bg-sky-500/15 border-sky-400/40 text-sky-300" : "bg-pink-500/15 border-pink-400/40 text-pink-300"}`}
                  >
                    {_sym}
                  </span>
                ) : null}
                <span role="button" tabIndex={0} aria-label="Male"
                  title="Male"
                  onClick={() => saveG("male")}
                  className={`inline-flex items-center justify-center h-6 w-6 rounded-md border text-xs ${_cur === "male" ? "bg-sky-500/25 border-sky-400 text-sky-200" : "bg-[#111622] border-[#242d40] text-slate-400 hover:text-sky-300"}`}
                >
                  ♂
                </span>
                <span role="button" tabIndex={0}
                  aria-label="Female"
                  title="Female"
                  onClick={() => saveG("female")}
                  className={`inline-flex items-center justify-center h-6 w-6 rounded-md border text-xs ${_cur === "female" ? "bg-pink-500/25 border-pink-400 text-pink-200" : "bg-[#111622] border-[#242d40] text-slate-400 hover:text-pink-300"}`}
                >
                  ♀
                </span>
              </>
            );
          })()}
        </span>
                          <span className="text-sm font-semibold text-white">
                            {rulesLang === "en" ? sec.titleEn : sec.titleHi}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-slate-400">
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>
                      {isOpen && (
                        <ul className="px-5 pb-4 pt-1 pl-12 space-y-2 text-xs text-slate-300 leading-relaxed list-disc">
                          {items.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "rank" && (() => {
            const rankSource = Array.isArray((state as unknown as { competitionRanks?: Array<{ user_id: string; competition_id?: string; pnl_pct: number; max_dd_pct?: number }> }).competitionRanks)
              ? (state as unknown as { competitionRanks: Array<{ user_id: string; competition_id?: string; pnl_pct: number; max_dd_pct?: number }> }).competitionRanks
              : [];
            const sortedRanks = [...rankSource].sort(
              (a, b) => (b.pnl_pct ?? 0) - (a.pnl_pct ?? 0) || (a.max_dd_pct ?? 0) - (b.max_dd_pct ?? 0)
            );
            const top100 = sortedRanks.slice(0, 100);
            const myIndex = sortedRanks.findIndex((r) => r.user_id === me.userId);
            const myRank = myIndex >= 0 ? myIndex + 1 : null;
            const cutoff100Pnl = sortedRanks[99]?.pnl_pct ?? null;
            const myPnl = myIndex >= 0 ? sortedRanks[myIndex].pnl_pct : 0;
            const gapToTop100 =
              myRank && myRank > 100 && cutoff100Pnl !== null
                ? (cutoff100Pnl - myPnl).toFixed(2)
                : null;

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-bold text-white tracking-tight select-none">
                      Leaderboard — Top 100
                    </h1>
                    <p className="text-xs text-slate-400 mt-0.5 select-none">
                      Ranked by % P&L. Your live position stays pinned below if outside Top 100.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-amber-400 bg-[#171e2e] border border-[#242d40] px-3 py-1.5 rounded-lg select-none">
                    {myRank ? `Your Rank #${myRank}` : "Unranked"}
                  </span>
                </div>

                <div className="rounded-xl bg-[#111622] border border-[#242d40] overflow-hidden">
                  {top100.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No rankings available yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#242d40]">
                      {top100.map((row, idx) => {
                        const isMe = row.user_id === me.userId;
                        return (
                          <div
                            key={`${row.user_id}-${idx}`}
                            className={`px-4 py-3 flex items-center justify-between text-xs ${
                              isMe ? "bg-emerald-500/10" : ""
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-amber-400 w-9">#{idx + 1}</span>
                              <span className="font-mono text-white">{row.user_id}</span>
                              {isMe && (
                                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                  You
                                </span>
                              )}
                            </div>
                            <span
                              className={`font-mono font-semibold ${
                                row.pnl_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                              }`}
                            >
                              {row.pnl_pct >= 0 ? `+${row.pnl_pct}%` : `${row.pnl_pct}%`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {myRank && myRank > 100 && (
                  <div className="rounded-xl bg-[#171e2e] border border-amber-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-amber-400">#{myRank}</span>
                      <span className="text-white font-medium">Your Live Rank</span>
                      <span className="font-mono text-slate-300">
                        {myPnl >= 0 ? `+${myPnl}%` : `${myPnl}%`}
                      </span>
                    </div>
                    {gapToTop100 !== null && (
                      <span className="font-mono text-emerald-400">
                        Need +{gapToTop100}% for Top 100
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {tab === "kyc" && (
            <form onSubmit={handleKycSubmit} className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> KYC ({me.userId})
                </h2>
                {me?.kyc?.locked && (
                  <button
                    type="button"
                    onClick={() => setEditingKycDetails((prev) => !prev)}
                    className="text-xs px-3 py-1 rounded-lg bg-[#111622] border border-slate-600 text-emerald-400 font-semibold hover:bg-slate-700"
                  >
                    {editingKycDetails ? "Cancel Edit" : "Edit"}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-100 block mb-1">Full Name</label>
                  <input
                    disabled={me?.kyc?.locked && !editingKycDetails}
                    value={kycForm.fullName}
                    onChange={(e) => setKycForm({ ...kycForm, fullName: e.target.value })}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-slate-100 block mb-1">Aadhaar Number</label>
                  <input
                    disabled={true}
                    value={kycForm.aadhaarNumber}
                    onChange={(e) => setKycForm({ ...kycForm, aadhaarNumber: e.target.value })}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular opacity-60 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="text-slate-100 block mb-1">PAN Number</label>
                  <input
                    disabled={true}
                    value={kycForm.panNumber}
                    onChange={(e) => setKycForm({ ...kycForm, panNumber: e.target.value.toUpperCase() })}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 uppercase font-mono num-tabular opacity-60 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="text-slate-100 block mb-1">Email ID</label>
                  <input
                    disabled={true}
                    value={kycForm.email}
                    onChange={(e) => setKycForm({ ...kycForm, email: e.target.value })}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 opacity-60 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="text-slate-100 block mb-1">City / State</label>
                  <input
                    disabled={me?.kyc?.locked && !editingKycDetails}
                    value={kycForm.cityState}
                    onChange={(e) => setKycForm({ ...kycForm, cityState: e.target.value })}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-slate-100 block mb-1">Instagram ID</label>
                  <input
                    disabled={me?.kyc?.locked && !editingKycDetails}
                    value={kycForm.instagramId}
                    onChange={(e) => setKycForm({ ...kycForm, instagramId: e.target.value })}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Phone Number</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        disabled={me?.kyc?.locked && !editingKycDetails}
                        value={String((kycForm as any)?.phoneNumber || (kycForm as any)?.mobile || "")}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                          setKycForm((prev: any) => ({ ...prev, phoneNumber: val, mobile: val }));
                        }}
                        placeholder="10-digit Phone Number"
                        className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 disabled:opacity-60"
                      />
                    </div>
              </div>

              {!me?.kyc?.locked && (
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400"
                >
                  Verify & Lock KYC
                </button>
              )}

              {me?.kyc?.locked && editingKycDetails && (
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400"
                >
                  Save Changes
                </button>
              )}
            </form>
          )}

          {tab === "support" && (
            <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-base font-bold text-slate-100">Support ({rootAdminEmail})</h2>
                <span className="text-xs font-mono num-tabular px-3 py-1 rounded-full bg-[#171e2e] border border-[#242d40] text-emerald-400 tabular-nums">
                  {remaining4h}/10 (4h)
                </span>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto p-3 rounded-xl bg-[#171e2e] border border-[#242d40]">
                {myThread.length === 0 ? (
                  <div className="text-xs text-slate-400">No messages.</div>
                ) : (
                  myThread.map((m) => (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded-xl text-xs max-w-lg ${
                        m.senderRole === "admin"
                          ? "bg-[#171e2e] border border-indigo-500/30 text-indigo-100"
                          : "bg-emerald-500/15 border border-[#00b386]/30 text-emerald-100 ml-auto"
                      }`}
                    >
                      <div className="text-[10px] opacity-75 mb-0.5">
                        {m.senderRole === "admin" ? rootAdminEmail : me.userId} • {m.timestamp}
                      </div>
                      <div>{m.text}</div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Message..."
                  className="flex-1 bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-xs text-slate-100"
                />
                <button
                  onClick={async () => {
                    const res = await sendSupportMessage(me.userId, false, chatInput);
                    if (!res.ok) notify(res.error || "Limit reached", "err");
                    else setChatInput("");
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs"
                >
                  Send
                </button>
              </div>
            </div>
          )}

          {tab === "admin" && effectiveRootAdmin && (() => {
            const allUsers = Object.values(state.users || {});
            const nowMs = Date.now();
            const dayMs = 24 * 60 * 60 * 1000;
            const totalUsers = allUsers.length;
            const newUsers24h = allUsers.filter((u) => {
              const t = Date.parse(String((u as any)?.createdAt || (u as any)?.created_at || ""));
              return Number.isFinite(t) && nowMs - t <= dayMs;
            }).length;
            const activeUsers = allUsers.filter((u: any) => {
              const t = Date.parse((u.lastActiveAt as any) || (u.last_active_at as any) || (u.updatedAt as any) || "");
              return Number.isFinite(t) && nowMs - t <= dayMs;
            }).length;

            const q = (adminSearchedUser || "").trim().toLowerCase();
            const matchedUser = q
              ? allUsers.find((u: any) =>
                  [u.userId, u.nickname, u.kyc && u.kyc.email, (u.email as any)]
                    .filter(Boolean)
                    .some((v) => String(v).toLowerCase().includes(q))
                ) || null
              : null;

            const BIO_BLOCKED_TERMS = [
              "fuck", "shit", "bitch", "asshole", "bastard", "dick", "slut", "whore",
              "madarchod", "bhenchod", "bhosdike", "chutiya", "gaandu", "gandu", "randi",
              "laude", "lund", "mc", "bc", "kutta", "kutiya", "harami"
            ];
            const hasBlockedBioWord = (txt: string) => {
              const norm = String(txt || "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, " ");
              const tokens = norm.split(/\s+/).filter(Boolean);
              return BIO_BLOCKED_TERMS.some((term) =>
                tokens.includes(term) || (term.length >= 5 && norm.includes(term))
              );
            };
            const formatCompactCount = (val: number) => {
              const n = Math.max(0, Number(val) || 0);
              if (n <= 99999) return n.toLocaleString("en-IN");
              if (n < 1_000_000) return `${(n / 1000).toFixed(2)}K`;
              return `${(n / 1_000_000).toFixed(2)}M`;
            };
            const applyLikesDelta = async (targetId: string, delta: number) => {
              const id = String(targetId || "").trim().toUpperCase();
              const parsed = Number(delta);
              if (!id || !Number.isFinite(parsed) || parsed === 0) {
                notify("0 se bada ya chhota valid number daalo (e.g. 50)", "err");
                return;
              }
              const d = Math.trunc(parsed);
              const u: any = (state.users as any)?.[id];
              if (!u) {
                notify(`${id} profile nahi mila`, "err");
                return;
              }
              const cur = Number(u.likesCount ?? u.likes ?? 0) || 0;
              const next = Math.max(0, cur + d);
              u.likesCount = next;
              u.likes = next;

              try {
                const token = await bpBearer();
                const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
                const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
                if (url && anonKey && token) {
                  await fetch(`${url}/rest/v1/profiles?user_id=eq.${encodeURIComponent(id)}`, {
                    method: "PATCH",
                    headers: {
                      "Content-Type": "application/json",
                      apikey: anonKey,
                      Authorization: `Bearer ${token}`,
                      Prefer: "return=minimal",
                    },
                    body: JSON.stringify({ likes_count: next, likes: next }),
                  });
                }
              } catch {}

              /* synced via state.users */

              setAuditLogs((prev) => [
                {
                  id: `AUD-L-${Date.now()}`,
                  action: d > 0 ? `LIKES_ADD (+${d})` : `LIKES_SUB (${d})`,
                  target: id,
                  reason: `Likes ${cur} -> ${next}`,
                  at: new Date().toISOString(),
                },
                ...prev,
              ]);
              notify(`${id} likes saved: ${formatCompactCount(next)}`, "ok");
            };
            const saveUserBio = (targetId: string, rawBio: string) => {
              const id = String(targetId || "").trim().toUpperCase();
              const cleaned = String(rawBio || "").trim();
              if (!bpIsAdminBioUser(String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase(), (state as any)?.users?.[String((state as any)?.currentUserId || (state as any)?.activeUserId || "BP001").trim().toUpperCase()]) && cleaned.length > 300) {
                notify("Bio 300 letters se zyada nahi ho sakta", "err");
                return;
              }
              if (bpBlockedBio(cleaned)) {
                notify("Bio mein gaali / badword allowed nahi hai", "err");
                return;
              }
              const u: any = (state.users as any)?.[id];
              if (!u) {
                notify(`${id} profile nahi mila`, "err");
                return;
              }
              u.bio = cleaned;
              notify("Bio save ho gaya", "ok");
            };
            const getBearer = async () => {
              if (typeof window === "undefined") return "";
              const keys = Object.keys(localStorage).filter((k) => k.includes("auth-token"));
              for (const k of keys) {
                try {
                  const raw = JSON.parse(localStorage.getItem(k) || "{}");
                  if (raw && raw.access_token) return String(raw.access_token);
                } catch {}
              }
              return "";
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
              Boolean((compRulesDraft as Record<string, unknown>)?.requireStopLossOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.requireTakeProfitOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.noHedgingOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.noMartingaleOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.noCopyTradingOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.noEaBotsOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.maxDailyTradesOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.maxTotalTradesOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.maxRiskPerTradePctOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.maxDailyLossUsdOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.maxFloatingLossPctOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.maxLotPerTradeOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.maxHoldMinutesOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.scalpingMinSecOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.newsBufferMinOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.dailyProfitCapPctOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.maxInactiveDaysOn),
              Boolean((compRulesDraft as Record<string, unknown>)?.payoutMinDaysOn),
            ].filter(Boolean).length;

            const applyPreset = (preset: "standard" | "strict" | "none") => {
              if (preset === "none") {
                setCompRulesDraft((r) => ({
                  ...r,
                  dailyDdOn: false, maxDdOn: false, profitOn: false, trailingOn: false,
                  minDaysOn: false, durationOn: false, maxLevOn: false, maxPosOn: false,
                  maxOpenOn: false, consistencyOn: false, minHoldOn: false, profitSplitOn: false,
                  noNews: false, noWeekend: false,
                  requireStopLossOn: false,
                  requireTakeProfitOn: false,
                  noHedgingOn: false,
                  noMartingaleOn: false,
                  noCopyTradingOn: false,
                  noEaBotsOn: false,
                  maxDailyTradesOn: false,
                  maxTotalTradesOn: false,
                  maxRiskPerTradePctOn: false,
                  maxDailyLossUsdOn: false,
                  maxFloatingLossPctOn: false,
                  maxLotPerTradeOn: false,
                  maxHoldMinutesOn: false,
                  scalpingMinSecOn: false,
                  newsBufferMinOn: false,
                  dailyProfitCapPctOn: false,
                  maxInactiveDaysOn: false,
                  payoutMinDaysOn: false,
                } as typeof r));
              } else if (preset === "strict") {
                setCompRulesDraft((r) => ({
                  ...r,
                  dailyDdOn: true, maxDdOn: true, profitOn: true, trailingOn: true,
                  minDaysOn: true, durationOn: true, maxLevOn: true, maxPosOn: true,
                  maxOpenOn: true, consistencyOn: true, minHoldOn: true, profitSplitOn: true,
                  noNews: true, noWeekend: true,
                  requireStopLossOn: true,
                  requireTakeProfitOn: true,
                  noHedgingOn: true,
                  noMartingaleOn: true,
                  noCopyTradingOn: true,
                  noEaBotsOn: true,
                  maxDailyTradesOn: true,
                  maxTotalTradesOn: true,
                  maxRiskPerTradePctOn: true,
                  maxDailyLossUsdOn: true,
                  maxFloatingLossPctOn: true,
                  maxLotPerTradeOn: true,
                  maxHoldMinutesOn: true,
                  scalpingMinSecOn: true,
                  newsBufferMinOn: true,
                  dailyProfitCapPctOn: true,
                  maxInactiveDaysOn: true,
                  payoutMinDaysOn: true,
                } as typeof r));
              } else {
                setCompRulesDraft((r) => ({
                  ...r,
                  dailyDdOn: true, maxDdOn: true, profitOn: true, trailingOn: false,
                  minDaysOn: false, durationOn: false, maxLevOn: false, maxPosOn: false,
                  maxOpenOn: false, consistencyOn: false, minHoldOn: false, profitSplitOn: false,
                  noNews: false, noWeekend: false,
                  requireStopLossOn: true,
                  requireTakeProfitOn: false,
                  noHedgingOn: false,
                  noMartingaleOn: false,
                  noCopyTradingOn: false,
                  noEaBotsOn: false,
                  maxDailyTradesOn: false,
                  maxTotalTradesOn: false,
                  maxRiskPerTradePctOn: false,
                  maxDailyLossUsdOn: false,
                  maxFloatingLossPctOn: false,
                  maxLotPerTradeOn: false,
                  maxHoldMinutesOn: false,
                  scalpingMinSecOn: false,
                  newsBufferMinOn: false,
                  dailyProfitCapPctOn: false,
                  maxInactiveDaysOn: false,
                  payoutMinDaysOn: false,
                } as typeof r));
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
                                  <span className="font-mono text-sm font-bold text-emerald-400">{targetU.userId}</span> {(() => { const _g = String((targetU as any)?.gender || (typeof bpLoadGenderLocal === "function" ? bpLoadGenderLocal((targetU as any)?.userId || "") : "") || "").toLowerCase(); const _sym = typeof bpGenderSymbol === "function" ? bpGenderSymbol(_g) : ""; return _sym ? <span data-bp-inspect-gender className={`ml-1.5 inline-flex items-center justify-center h-5 w-5 rounded border text-[11px] font-bold ${_g === "male" ? "bg-sky-500/15 border-sky-400/40 text-sky-300" : "bg-pink-500/15 border-pink-400/40 text-pink-300"}`}>{_sym}</span> : null; })()}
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
                            <div className="rounded-xl bg-[#0d1118] border border-[#242d40] p-4 space-y-3">
  <div className="text-xs font-semibold text-white">Profile Details</div>
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
    <div className="rounded-lg bg-[#111622] border border-[#242d40] px-3 py-2">
      <div className="text-[11px] text-slate-400">Email</div>
      <div className="font-mono text-slate-100 break-all mt-0.5">{String((targetU as any)?.email || (targetU as any)?.kyc?.email || "—")}</div>
    </div>
    <div className="rounded-lg bg-[#111622] border border-[#242d40] px-3 py-2">
      <div className="text-[11px] text-slate-400">Phone</div>
      <div className="font-mono text-slate-100 mt-0.5">{(() => { const resolvedPhone = String(
  (targetU as any)?.phone ||
  (targetU as any)?.phoneNumber ||
  (targetU as any)?.kyc?.phone ||
  (targetU as any)?.kyc?.phoneNumber ||
  (/^[0-9]{10}$/.test(String((targetU as any)?.kyc?.cityState || "").trim())
    ? String((targetU as any)?.kyc?.cityState || "").trim()
    : "")
).trim(); return resolvedPhone || "—"; })()}</div>
    </div>
    <div className="rounded-lg bg-[#111622] border border-[#242d40] px-3 py-2">
      <div className="text-[11px] text-slate-400">Likes</div>
      <div className="font-mono text-slate-100 mt-0.5">{String((targetU as any)?.likesCount ?? (targetU as any)?.likes ?? 0)}</div>
    </div>
  </div>
  <div className="rounded-lg bg-[#111622] border border-[#242d40] px-3 py-2.5">
    <div className="text-[11px] text-slate-400 mb-1">Bio</div>
    <div className="text-xs text-slate-200 whitespace-pre-line break-words leading-relaxed">
      {String((targetU as any)?.bio || "").trim() || "No bio set"}
    </div>
  </div>
</div><div className="text-xs font-semibold text-white">All KYC Fields</div>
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
                        </div>
                      </div>
                    );
                  })()}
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
                  <div className="rounded-lg bg-[#0B0F15] border border-[#242d40] p-3 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Prop & Risk Rules (18)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {[
                        { key: "requireStopLoss", label: "Mandatory Stop Loss", def: "1", unit: "SL" },
                        { key: "requireTakeProfit", label: "Mandatory Take Profit", def: "1", unit: "TP" },
                        { key: "noHedging", label: "No Hedging", def: "1", unit: "Lock" },
                        { key: "noMartingale", label: "No Martingale / Grid", def: "1", unit: "Cap" },
                        { key: "noCopyTrading", label: "No Copy / Signal Mirror", def: "1", unit: "Flag" },
                        { key: "noEaBots", label: "No EA / Algo Bots", def: "1", unit: "Bot" },
                        { key: "maxDailyTrades", label: "Max Daily Trades", def: "20", unit: "/day" },
                        { key: "maxTotalTrades", label: "Max Total Trades", def: "200", unit: "Trades" },
                        { key: "maxRiskPerTradePct", label: "Max Risk Per Trade (%)", def: "2", unit: "%" },
                        { key: "maxDailyLossUsd", label: "Max Daily Loss ($)", def: "250", unit: "$" },
                        { key: "maxFloatingLossPct", label: "Max Floating Loss (%)", def: "5", unit: "%" },
                        { key: "maxLotPerTrade", label: "Max Lot Size", def: "5", unit: "Lot" },
                        { key: "maxHoldMinutes", label: "Max Trade Hold (Min)", def: "1440", unit: "Min" },
                        { key: "scalpingMinSec", label: "Min Scalping Hold (Sec)", def: "30", unit: "Sec" },
                        { key: "newsBufferMin", label: "News Buffer Window (Min)", def: "5", unit: "Min" },
                        { key: "dailyProfitCapPct", label: "Daily Profit Cap (%)", def: "15", unit: "%" },
                        { key: "maxInactiveDays", label: "Inactivity Limit (Days)", def: "7", unit: "Days" },
                        { key: "payoutMinDays", label: "Min Days Before Payout", def: "5", unit: "Days" },
                      ].map((rule) => {
                        const stateMap = compRulesDraft as unknown as Record<string, unknown>;
                        const enabled = Boolean(stateMap?.[`${rule.key}On`]);
                        const val = String(stateMap?.[rule.key] ?? rule.def);
                        return (
                          <div key={rule.key} className="flex items-center justify-between gap-2 rounded-md bg-[#111622] border border-[#242d40] px-2.5 py-2">
                            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={(e) => setCompRulesDraft((prev) => ({
                                  ...(prev as unknown as Record<string, unknown>),
                                  [`${rule.key}On`]: e.target.checked,
                                } as unknown as typeof prev))}
                              />
                              <span>{rule.label}</span>
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={val}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setCompRulesDraft((prev) => ({
                                    ...(prev as unknown as Record<string, unknown>),
                                    [rule.key]: nextVal,
                                  } as unknown as typeof prev));
                                }}
                                className="w-16 px-2 py-1 rounded bg-[#0B0F15] border border-[#242d40] font-mono text-slate-100"
                              />
                              <span className="text-[10px] font-mono text-slate-400 w-9 text-right">{rule.unit}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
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
                  <div className="rounded-lg bg-[#0B0F15] border border-[#242d40] p-3 space-y-2 mt-3">
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Live & Active Competitions</div>
                      <span className="text-[10px] font-mono text-emerald-400">{(state.competitions || []).filter((c) => c.status === "Live").length} Live</span>
                    </div>
                    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                      {(state.competitions || []).filter((c) => !hiddenCompIds.includes(c.id) && String(c.status) !== "Closed").map((c) => (
                        <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#111622] border border-[#242d40] px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">{c.title}</div>
                            <div className="text-[10px] font-mono text-slate-400">{c.id} • {c.entryBp} BP • {c.status || "Live"}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {String(c.status) !== "Closed" && (
                              <button
                                type="button"
                                onClick={async () => {
    const token = await bpBearer();
    if (!token) { notify("Admin session missing", "err"); return; }
    const res = await fetch("/api/admin/ops", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind: "competition_close", id: c.id, competitionId: c.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) { notify(data?.error || "Close failed", "err"); return; }
    setHiddenCompIds((prev) => (prev.includes(c.id) ? prev : [...prev, c.id]));
    setCompRows((prev) => prev.filter((r) => r.id !== c.id));
    notify(`Competition "${c.title}" closed!`, "ok");
  }}
                                className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-semibold hover:bg-amber-500/25"
                              >
                                Close
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
    const token = await bpBearer();
    if (!token) { notify("Admin session missing", "err"); return; }
    const res = await fetch("/api/admin/ops", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind: "competition_delete", id: c.id, competitionId: c.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) { notify(data?.error || "Remove failed", "err"); return; }
    setHiddenCompIds((prev) => (prev.includes(c.id) ? prev : [...prev, c.id]));
    setCompRows((prev) => prev.filter((r) => r.id !== c.id));
    notify(`Competition "${c.title}" removed!`, "ok");
  }}
                              className="px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-semibold hover:bg-rose-500/25"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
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
