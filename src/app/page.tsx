"use client";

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
    instagramId: "",
  });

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
        fullName: me.kyc.fullName || "",
        aadhaarNumber: me.kyc.aadhaarNumber || "",
        panNumber: me.kyc.panNumber || "",
        email: me.kyc.email || authUser?.email || "",
        mobile: me.kyc.mobile || "",
        cityState: me.kyc.cityState || "",
        instagramId: me.kyc.instagramId || "",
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
            <img src="/logo.png" alt="BharatPips" style={{ height: "38px", width: "auto", maxWidth: "150px", objectFit: "contain" }} className="rounded-lg bg-[#131926] px-2 py-1 border border-[#242d40]/80 shrink-0" />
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
    const px = p.symbol === selectedSymbol ? liveMarketPrice : p.entryPrice;
    return sum + calcPositionPnl(p.side, p.lots, p.entryPrice, px, spec.contractSize, p.swapCost);
  }, 0);

  const spreadRate = Number((activeSymbolSpec as { spreadPct?: number; spread?: number }).spreadPct ?? (activeSymbolSpec as { spread?: number }).spread ?? 0.0004); const swapLongRate = Number((activeSymbolSpec as { swapLong?: number }).swapLong ?? -0.45); const swapShortRate = Number((activeSymbolSpec as { swapShort?: number }).swapShort ?? -0.15); const askPrice = liveMarketPrice * (1 + (Number.isFinite(spreadRate) ? spreadRate : 0.0004)); const bidPrice = liveMarketPrice; const previewSwapVal = ((previewSide === "BUY" ? swapLongRate : swapShortRate) * (Number(orderLots) || 0)); const computedEquity = activeAcc ? Number((activeAcc.balance + liveFloatingPnl).toFixed(2)) : 0;

  const inspectedTrader = inspectedUserId ? state.users[inspectedUserId] : null;
  const searchTrimmed = playerSearchQuery.trim().toLowerCase();
  const matchedPlayers = Object.values(state.users).filter((u) => {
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
    if (me.kyc.locked) {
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
    ...(isRootAdmin ? [{ id: "admin" as const, label: "Admin", icon: <Crown className="w-4 h-4" /> }] : []),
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
                  me.kyc.status === "Verified"
                    ? "bg-emerald-500/15 text-emerald-400 border-[#00b386]/30"
                    : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                }`}
              >
                KYC: {me.kyc.status}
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
                  <div className="h-1.5 w-full rounded-full bg-[#111622] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${clampedGoalPct}%` }}
                    />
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
                      <div className="font-mono num-tabular font-bold text-amber-300 mt-1">{me.drawdownAlertPct}%</div>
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
                  <div>
                    <label className="text-slate-100 block mb-1">Goal Progress (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={profileGoalPctInput}
                      onChange={(e) => setProfileGoalPctInput(Number(e.target.value))}
                      className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-slate-100 font-mono num-tabular"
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
                  {state.competitions.map((comp) => {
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
                            <span>Daily DD {comp.rules.maxDailyDrawdownPct}%</span>
                            <span>Max DD {comp.rules.maxTotalDrawdownPct}%</span>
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
          )}

          {tab === "rules" && (
            <div className="max-w-4xl space-y-5">
              <div className="rounded-xl bg-[#111622] border border-[#242d40] overflow-hidden">
                <div className="px-6 py-5 border-b border-[#242d40] bg-[#0e131d] flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-emerald-400 select-none">
                      <span>Rulebook & Compliance</span>
                      <span className="text-slate-600">/</span>
                      <span className="text-slate-400">Effective v1.0</span>
                    </div>
                    <h1 className="text-xl font-bold text-white tracking-tight select-none">
                      BharatPips Official Rules & Terms
                    </h1>
                    <p className="text-xs text-slate-400 max-w-2xl select-none">
                      Standard operating rules governing accounts, KYC, BP wallet transactions, competitions, private battles, trade execution, and disputes.
                    </p>
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-400 border border-[#242d40] bg-[#111622] px-3 py-2 rounded-lg select-none">
                    <div>DOC-ID: BP-RULES-01</div>
                    <div className="text-amber-400 mt-0.5">8 SECTIONS</div>
                  </div>
                </div>

                <div className="px-6 py-3 border-b border-[#242d40] bg-[#111622] flex items-center gap-1.5 overflow-x-auto">
                  {[
                    ["01", "Risk"],
                    ["02", "KYC"],
                    ["03", "BP & Refund"],
                    ["04", "Competitions"],
                    ["05", "Battles"],
                    ["06", "Execution"],
                    ["07", "Fair Play"],
                    ["08", "Disputes"],
                  ].map(([num, label]) => (
                    <a
                      key={num}
                      href={`#rule-sec-${num}`}
                      className="shrink-0 px-2.5 py-1.5 rounded-md text-[11px] font-mono text-slate-300 hover:text-white hover:bg-[#171e2e] border border-transparent hover:border-[#242d40] transition-colors"
                    >
                      <span className="text-amber-400 mr-1.5">{num}</span>
                      {label}
                    </a>
                  ))}
                </div>

                <div className="divide-y divide-[#242d40]">
                  <section id="rule-sec-01" className="p-6 scroll-mt-20">
                    <div className="flex items-baseline gap-3 mb-3">
                      <span className="font-mono text-xs font-semibold text-amber-400">01</span>
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
                        Platform Nature & Risk Disclosure
                      </h2>
                    </div>
                    <dl className="space-y-2.5 pl-7 border-l border-[#242d40]/90 text-xs leading-relaxed">
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">1.1</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Skill & Simulation Platform:</strong> BharatPips is a skill-based trading competition and private battle platform using virtual trading accounts and BharatPips Points (BP).</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">1.2</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">No Brokerage or Advice:</strong> BharatPips does not act as a stockbroker, exchange, or investment advisor. Nothing on the app is financial advice or a guarantee of profit.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">1.3</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Market Risk:</strong> Virtual trades follow live or simulated market prices. Participation does not guarantee rewards, prizes, or returns.</dd>
                      </div>
                    </dl>
                  </section>

                  <section id="rule-sec-02" className="p-6 scroll-mt-20">
                    <div className="flex items-baseline gap-3 mb-3">
                      <span className="font-mono text-xs font-semibold text-amber-400">02</span>
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
                        Account, Eligibility & KYC Policy
                      </h2>
                    </div>
                    <dl className="space-y-2.5 pl-7 border-l border-[#242d40]/90 text-xs leading-relaxed">
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">2.1</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">One Account Per Person:</strong> Each user may hold only one BharatPips account (such as #BP001). Duplicate, fake, or shared accounts are strictly prohibited.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">2.2</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Mandatory KYC:</strong> Users must complete KYC verification with accurate Aadhaar, PAN, and Email details before accessing top-ups, paid competitions, or prize payouts.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">2.3</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Locked Details:</strong> Once verified, Email and KYC identity details remain locked. Mismatched or false information may result in payout rejection or permanent account suspension.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">2.4</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Account Security:</strong> Users are responsible for all actions taken from their account.</dd>
                      </div>
                    </dl>
                  </section>

                  <section id="rule-sec-03" className="p-6 scroll-mt-20">
                    <div className="flex items-baseline gap-3 mb-3">
                      <span className="font-mono text-xs font-semibold text-amber-400">03</span>
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
                        BP Coins, Top-Up & Refund Policy
                      </h2>
                    </div>
                    <dl className="space-y-2.5 pl-7 border-l border-[#242d40]/90 text-xs leading-relaxed">
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">3.1</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">BP Usage:</strong> BP coins are used to enter paid competitions, create private battle rooms, or unlock additional battle slots.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">3.2</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Top-Ups & Coupons:</strong> BP credits are issued only after successful payment verification. Coupon codes are subject to validity dates, usage limits, and eligibility checks.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-amber-400">3.3</dt>
                        <dd className="text-slate-300"><strong className="text-amber-300 font-medium">Non-Refundable Actions:</strong> BP spent on creating a private battle room (100 BP base) or adding extra player slots (100 BP per +5 slots) is non-refundable once processed. Entry fees for completed or breached competitions are non-refundable.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-emerald-400">3.4</dt>
                        <dd className="text-slate-300"><strong className="text-emerald-300 font-medium">Automatic Refunds:</strong> If a competition is cancelled before start due to insufficient minimum participants, the entry BP will be refunded automatically once (no duplicate refunds).</dd>
                      </div>
                    </dl>
                  </section>

                  <section id="rule-sec-04" className="p-6 scroll-mt-20">
                    <div className="flex items-baseline gap-3 mb-3">
                      <span className="font-mono text-xs font-semibold text-amber-400">04</span>
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
                        Competition Rules
                      </h2>
                    </div>
                    <dl className="space-y-2.5 pl-7 border-l border-[#242d40]/90 text-xs leading-relaxed">
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">4.1</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Pre-Join Visibility:</strong> Entry fee (or Free + Pass requirement), prize pool, seat limit, start/end schedule, and drawdown limits are displayed before joining and locked once published.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">4.2</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Competition Lifecycle:</strong> Open / Upcoming (registrations & waitlist), Active / Live (trading & rules active), Freeze Window (pre-settlement lock), and Completed / Cancelled (final ranks, rewards, or refunds).</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">4.3</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Seats & Waitlist:</strong> When maximum seats are full, new users join the waitlist and are promoted in order if a seat opens.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-amber-400">4.4</dt>
                        <dd className="text-slate-300"><strong className="text-amber-300 font-medium">Trading & Breach Rules:</strong> Daily Drawdown Limit and Max Total Drawdown Limit are enforced automatically. Crossing any risk limit marks the account as Breached, closes open positions, and blocks further trading.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">4.5</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Ranking & Tie-Breaker:</strong> Rankings are calculated per competition using % P&L. Ties are resolved by higher consistency, lower max drawdown, or earlier qualification time.</dd>
                      </div>
                    </dl>
                  </section>

                  <section id="rule-sec-05" className="p-6 scroll-mt-20">
                    <div className="flex items-baseline gap-3 mb-3">
                      <span className="font-mono text-xs font-semibold text-amber-400">05</span>
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
                        Private Battle Rules (Friends Room)
                      </h2>
                    </div>
                    <dl className="space-y-2.5 pl-7 border-l border-[#242d40]/90 text-xs leading-relaxed">
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">5.1</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Room Setup & Capacity:</strong> Users can add friends by ID or nickname and create private rooms for 2 to 10 participants (base 5 slots; expandable via BP).</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">5.2</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Active Battle Limit:</strong> A user may participate in a maximum of 2 active or waiting battles at the same time. To join a third battle, one existing battle must be completed or left.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">5.3</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Equal Conditions:</strong> Every participant in a battle receives the exact same starting capital, duration (1 to 168 hours), and trading rules.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-emerald-400">5.4</dt>
                        <dd className="text-slate-300"><strong className="text-emerald-300 font-medium">Privacy Rule:</strong> During a battle, participants can only view each other's % P&L and rank. Exact rupee/BP balances and open trade details stay hidden.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">5.5</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Host Inactivity:</strong> If a battle host remains offline for 30 minutes before the battle starts, the room may be closed automatically.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">5.6</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Winner Determination:</strong> When the battle timer ends, the eligible participant with the highest % P&L (without breaching rules) wins.</dd>
                      </div>
                    </dl>
                  </section>

                  <section id="rule-sec-06" className="p-6 scroll-mt-20">
                    <div className="flex items-baseline gap-3 mb-3">
                      <span className="font-mono text-xs font-semibold text-amber-400">06</span>
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
                        Trading & Execution Rules
                      </h2>
                    </div>
                    <dl className="space-y-2.5 pl-7 border-l border-[#242d40]/90 text-xs leading-relaxed">
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">6.1</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Account Requirement:</strong> Trades can only be placed using an active Competition or Battle trading account.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">6.2</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Balance vs. Equity:</strong> Balance updates only when a trade is closed (realized P&L). Equity fluctuates live with open trades (Equity = Balance + Live Floating P&L).</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">6.3</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">SL / TP & Swaps:</strong> Stop Loss, Take Profit, and daily/overnight swap calculations apply according to the selected instrument's specifications.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">6.4</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Server-Side Validation:</strong> All margins, risk limits, SL/TP triggers, and breach checks are validated on the server.</dd>
                      </div>
                    </dl>
                  </section>

                  <section id="rule-sec-07" className="p-6 scroll-mt-20">
                    <div className="flex items-baseline gap-3 mb-3">
                      <span className="font-mono text-xs font-semibold text-amber-400">07</span>
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
                        Fair Play & Anti-Abuse Policy
                      </h2>
                    </div>
                    <dl className="space-y-2.5 pl-7 border-l border-[#242d40]/90 text-xs leading-relaxed">
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-amber-400">7.1</dt>
                        <dd className="text-slate-300"><strong className="text-amber-300 font-medium">Prohibited Conduct:</strong> Exploiting bugs, price feed errors, API manipulation, wash trading, collusion between accounts, or automated bots is strictly forbidden.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">7.2</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Penalties:</strong> Violations may lead to trade cancellation, disqualification from competitions/battles, forfeiture of BP/prizes, or permanent account ban.</dd>
                      </div>
                    </dl>
                  </section>

                  <section id="rule-sec-08" className="p-6 scroll-mt-20">
                    <div className="flex items-baseline gap-3 mb-3">
                      <span className="font-mono text-xs font-semibold text-amber-400">08</span>
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
                        Support & Dispute Policy
                      </h2>
                    </div>
                    <dl className="space-y-2.5 pl-7 border-l border-[#242d40]/90 text-xs leading-relaxed">
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">8.1</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Support Access:</strong> Users can raise issues through the in-app Support Chat.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">8.2</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Fair Rate Limit:</strong> Client messages in support chat are limited to 10 messages per 4 hours to keep response times fast.</dd>
                      </div>
                      <div className="grid grid-cols-[44px_1fr] gap-2">
                        <dt className="font-mono text-slate-400">8.3</dt>
                        <dd className="text-slate-300"><strong className="text-white font-medium">Final Decision:</strong> In case of technical disputes, server logs and recorded competition rule snapshots serve as the final record.</dd>
                      </div>
                    </dl>
                  </section>
                </div>
              </div>
            </div>
          )}

          {tab === "rank" && (
            <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" /> Competition Ranks
                </h2>
                <select
                  value={selectedRankCompId}
                  onChange={(e) => setSelectedRankCompId(e.target.value)}
                  className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-1.5 text-xs text-slate-100"
                >
                  {state.competitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id} • {c.title}
                    </option>
                  ))}
                </select>
              </div>

              {filteredRanks.length === 0 ? (
                <div className="text-xs text-slate-400">No rank entries for this competition yet.</div>
              ) : (
                <div className="space-y-2">
                  {filteredRanks.map((row) => (
                    <div
                      key={row.id}
                      className="p-3 rounded-xl bg-[#171e2e]/90 border border-[#242d40] flex items-center justify-between text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectedUserId(row.userId)}
                        className="flex items-center gap-2.5 text-left"
                      >
                        <span className="font-mono num-tabular font-bold text-amber-300">#{row.rankPos}</span>
                        <TraderAvatarBadge avatarId={state.users[row.userId]?.avatarId} size="sm" />
                        <div>
                          <div className="font-semibold text-slate-100">{row.nickname}</div>
                          <div className="text-[11px] font-mono num-tabular text-slate-400">
                            #{row.userId} • {row.status}
                          </div>
                        </div>
                      </button>
                      <span className={`font-mono num-tabular font-bold tabular-nums ${row.pnlPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {row.pnlPct >= 0 ? `+${row.pnlPct}%` : `${row.pnlPct}%`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "kyc" && (
            <form onSubmit={handleKycSubmit} className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> KYC ({me.userId})
                </h2>
                {me.kyc.locked && (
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
                    disabled={me.kyc.locked && !editingKycDetails}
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
                    disabled={me.kyc.locked && !editingKycDetails}
                    value={kycForm.cityState}
                    onChange={(e) => setKycForm({ ...kycForm, cityState: e.target.value })}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-slate-100 block mb-1">Instagram ID</label>
                  <input
                    disabled={me.kyc.locked && !editingKycDetails}
                    value={kycForm.instagramId}
                    onChange={(e) => setKycForm({ ...kycForm, instagramId: e.target.value })}
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
              </div>

              {!me.kyc.locked && (
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold text-xs hover:bg-emerald-400"
                >
                  Verify & Lock KYC
                </button>
              )}

              {me.kyc.locked && editingKycDetails && (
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

          {tab === "admin" && isRootAdmin && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#11161F] border border-amber-500/30 p-4 flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-400" /> Admin
                </h2>
                <span className="text-xs text-slate-400">{rootAdminEmail}</span>
              </div>

              <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-emerald-400" /> Coupons
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <input
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    placeholder="CODE"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <select
                    value={newDiscType}
                    onChange={(e) => setNewDiscType(e.target.value as "FLAT_INR" | "PERCENT")}
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2"
                  >
                    <option value="PERCENT">%</option>
                    <option value="FLAT_INR">₹</option>
                  </select>
                  <input
                    type="number"
                    value={newDiscVal}
                    onChange={(e) => setNewDiscVal(Number(e.target.value))}
                    placeholder="Value"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="number"
                    value={newMinInr}
                    onChange={(e) => setNewMinInr(Number(e.target.value))}
                    placeholder="Min INR"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="date"
                    value={newValidUntil}
                    onChange={(e) => setNewValidUntil(e.target.value)}
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="number"
                    value={newMaxUses}
                    onChange={(e) => setNewMaxUses(Number(e.target.value))}
                    placeholder="Max Uses"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="number"
                    value={newPerUser}
                    onChange={(e) => setNewPerUser(Number(e.target.value))}
                    placeholder="Per User"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <button
                    onClick={async () => {
                      if (!newCode.trim()) return;
                      await createCoupon({
                        code: newCode,
                        discountType: newDiscType,
                        discountValue: newDiscVal,
                        minTopupInr: newMinInr,
                        validUntil: newValidUntil,
                        maxTotalUses: newMaxUses,
                        perUserLimit: newPerUser,
                        active: true,
                      });
                      notify(`Saved ${newCode}`);
                    }}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold px-3 py-2"
                  >
                    Save
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" /> Competitions
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <input
                    value={compTitle}
                    onChange={(e) => setCompTitle(e.target.value)}
                    placeholder="Title"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 col-span-2"
                  />
                  <select
                    value={compEntryType}
                    onChange={(e) => setCompEntryType(e.target.value as "Paid" | "FreeWithPass")}
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2"
                  >
                    <option value="Paid">Paid (BP)</option>
                    <option value="FreeWithPass">Pass</option>
                  </select>
                  <input
                    type="number"
                    value={compEntryBp}
                    onChange={(e) => setCompEntryBp(Number(e.target.value))}
                    placeholder="Entry BP"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    value={compPass}
                    onChange={(e) => setCompPass(e.target.value)}
                    placeholder="Pass Code"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="number"
                    value={compPrizeBp}
                    onChange={(e) => setCompPrizeBp(Number(e.target.value))}
                    placeholder="Prize BP"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="number"
                    value={compMaxSeats}
                    onChange={(e) => setCompMaxSeats(Number(e.target.value))}
                    placeholder="Max Seats"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="number"
                    value={compMinSeats}
                    onChange={(e) => setCompMinSeats(Number(e.target.value))}
                    placeholder="Min Seats"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="number"
                    value={compDailyDd}
                    onChange={(e) => setCompDailyDd(Number(e.target.value))}
                    placeholder="Daily DD %"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <input
                    type="number"
                    value={compTotalDd}
                    onChange={(e) => setCompTotalDd(Number(e.target.value))}
                    placeholder="Total DD %"
                    className="bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 font-mono num-tabular"
                  />
                  <button
                    onClick={async () => {
                      if (!compTitle.trim()) return;
                      await createCompetition({
                        title: compTitle,
                        status: "Open",
                        entryType: compEntryType,
                        entryBp: Math.max(100, compEntryBp),
                        requiredPass: compEntryType === "FreeWithPass" ? compPass : undefined,
                        prizePoolBp: compPrizeBp,
                        maxEntries: compMaxSeats,
                        minEntries: compMinSeats,
                        startAt: "2026-12-17 14:30 IST",
                        endAt: "2026-12-19 22:00 IST",
                        rules: {
                          maxLeverage: 1,
                          maxDailyDrawdownPct: compDailyDd,
                          maxTotalDrawdownPct: compTotalDd,
                          minTradingDays: 2,
                          profitTargetPct: 10,
                        },
                        tieBreakerRule: "Higher % P&L -> Lower Drawdown",
                      });
                      notify("Published.");
                    }}
                    className="col-span-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl font-semibold px-3 py-2"
                  >
                    Publish
                  </button>
                </div>

                {state.competitions.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-[#171e2e] border border-[#242d40] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <strong className="font-mono num-tabular">{c.id}</strong> • {c.title} • {c.joinedIds.length}/{c.maxEntries} •{" "}
                      <span className="text-amber-300">{c.status}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(["Open", "Live", "Freeze", "Settled", "Cancelled"] as CompetitionStatus[]).map((st) => (
                        <button
                          key={st}
                          onClick={async () => {
                            const r = await transitionCompetitionStatus(c.id, st);
                            notify(r.message);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#111622] hover:bg-slate-700 text-slate-100"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-400" /> KYC Lookup
                  </h3>
                  <input
                    value={kycLookupId}
                    onChange={(e) => setKycLookupId(e.target.value.toUpperCase())}
                    placeholder="BP001"
                    className="w-full bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2 text-xs font-mono num-tabular"
                  />
                  {state.users[kycLookupId] ? (
                    <div className="p-3 rounded-xl bg-[#171e2e] border border-[#242d40] text-xs space-y-1">
                      <div><strong>ID:</strong> <span className="font-mono num-tabular">{state.users[kycLookupId].userId}</span></div>
                      <div><strong>Name:</strong> {state.users[kycLookupId].kyc.fullName || "—"}</div>
                      <div><strong>Aadhaar:</strong> <span className="font-mono num-tabular">{state.users[kycLookupId].kyc.aadhaarNumber || "—"}</span></div>
                      <div><strong>PAN:</strong> <span className="font-mono num-tabular">{state.users[kycLookupId].kyc.panNumber || "—"}</span></div>
                      <div><strong>Email:</strong> {state.users[kycLookupId].kyc.email || "—"}</div>
                      <div><strong>Status:</strong> {state.users[kycLookupId].kyc.status}</div>
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => adminSetKycStatus(kycLookupId, "Verified")}
                          className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 border border-[#00b386]/30"
                        >
                          Verify
                        </button>
                        <button
                          onClick={() => adminSetKycStatus(kycLookupId, "Needs Fix", "Fix required")}
                          className="px-3 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        >
                          Needs Fix
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400">Not found: {kycLookupId}</div>
                  )}
                </div>

                <div className="rounded-2xl bg-[#111622] border border-[#242d40] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-100">Support Thread</h3>
                    <select
                      value={adminSelectedThreadUser}
                      onChange={(e) => setAdminSelectedThreadUser(e.target.value)}
                      className="bg-[#171e2e] border border-[#242d40] rounded-lg px-2.5 py-1 text-xs font-mono num-tabular"
                    >
                      {Object.keys(state.users).map((uid) => (
                        <option key={uid} value={uid}>
                          {uid}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto p-2.5 rounded-xl bg-[#171e2e] border border-[#242d40] text-xs">
                    {adminThread.length === 0 ? (
                      <div className="text-slate-400">No messages.</div>
                    ) : (
                      adminThread.map((m) => (
                        <div key={m.id} className="p-2 rounded-lg bg-[#171e2e]">
                          <strong>{m.senderRole === "admin" ? "Admin" : m.senderId}:</strong> {m.text}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex gap-2 text-xs">
                    <input
                      value={adminReplyInput}
                      onChange={(e) => setAdminReplyInput(e.target.value)}
                      placeholder="Reply..."
                      className="flex-1 bg-[#171e2e] border border-[#242d40] rounded-xl px-3 py-2"
                    />
                    <button
                      onClick={async () => {
                        await sendSupportMessage(adminSelectedThreadUser, true, adminReplyInput);
                        setAdminReplyInput("");
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-semibold"
                    >
                      Reply
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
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



















