"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  Award,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Heart,
  Lock,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Swords,
  Target,
  Ticket,
  Trophy,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { usePlatform, CompetitionStatus } from "@/modules/auth/platformStore";
import { TRADER_AVATARS, TraderAvatarBadge, getTraderAvatar } from "@/data/traderAvatars";

type NavTab =
  | "overview"
  | "trade"
  | "competitions"
  | "battles"
  | "wallet"
  | "kyc"
  | "support"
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

  const [tab, setTab] = useState<NavTab>("overview");
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [reportTab, setReportTab] = useState<"weekly" | "monthly">("weekly");

  const [topupInr, setTopupInr] = useState<string>("500");
  const [couponInput, setCouponInput] = useState<string>("");

  const me = state.users[state.currentUserId];
  const [profileNickInput, setProfileNickInput] = useState("");
  const [profileAvatarInput, setProfileAvatarInput] = useState("bull-crest");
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
      setProfileAvatarInput(me.avatarId || "bull-crest");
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

  const [friendQuery, setFriendQuery] = useState("");
  const [battleTitle, setBattleTitle] = useState("");
  const [battleMax, setBattleMax] = useState(2);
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
      setBannerMsg(`Account #: ${me.userId}`);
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
      setAuthError(res.error || "OTP send nahi ho paya");
    } else {
      setOtpSentFor("register");
      setAuthNotice("Email par OTP bhej diya gaya hai. Neeche OTP aur Password daal kar account banayein.");
    }
  };

  const handleVerifyRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthMessages();
    setSubmittingAuth(true);
    const res = await verifyRegisterOtpAndCreateAccount(authEmail, otpInput, authPass);
    setSubmittingAuth(false);
    if (!res.ok) {
      setAuthError(res.error || "OTP verification failed");
    } else if (res.accountNumber) {
      setBannerMsg(`Account created! Aapka unique Account Number hai: ${res.accountNumber}`);
    }
  };

  const handleSendForgotOtp = async () => {
    clearAuthMessages();
    setSubmittingAuth(true);
    const res = await sendForgotPasswordOtp(authEmail);
    setSubmittingAuth(false);
    if (!res.ok) {
      setAuthError(res.error || "Reset OTP nahi bhej paye");
    } else {
      setOtpSentFor("forgot");
      setAuthNotice("Password reset OTP email par bhej diya gaya hai. OTP aur naya password daalein.");
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthMessages();
    setSubmittingAuth(true);
    const res = await verifyOtpAndResetPassword(authEmail, otpInput, newPassInput);
    setSubmittingAuth(false);
    if (!res.ok) {
      setAuthError(res.error || "Password reset failed");
    } else {
      setBannerMsg("Password successfully change ho gaya hai!");
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B0E14] text-slate-200 flex items-center justify-center text-sm">
        Connecting to BharatPips...
      </div>
    );
  }

  if (!authUser || !me) {
    return (
      <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-[#131822] border border-slate-800 p-6 shadow-2xl space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <img
              src="/logo.png"
              alt="BharatPips"
              className="h-20 w-auto max-w-[260px] object-contain px-3 py-1.5 rounded-xl bg-[#0E131D] border border-slate-700/80"
            />
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
              {supabaseConnected ? "Supabase Live" : "Offline"}
            </span>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-slate-900 p-1 border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => {
                setAuthScreen("login");
                clearAuthMessages();
              }}
              className={`py-2 rounded-lg font-semibold transition ${
                authScreen === "login" ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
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
                authScreen === "register" ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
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
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200">
              {authNotice}
            </div>
          )}

          {authScreen === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 block mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-300">Password</label>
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
                  placeholder="Apna password daalein"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
                />
              </div>

              <button
                disabled={submittingAuth}
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 disabled:opacity-60"
              >
                {submittingAuth ? "Signing in..." : "Login"}
              </button>
            </form>
          )}

          {authScreen === "register" && (
            <form onSubmit={handleVerifyRegisterSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 block mb-1">Email Address (OTP yahan aayega)</label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
                  />
                  <button
                    type="button"
                    disabled={submittingAuth}
                    onClick={handleSendRegisterOtp}
                    className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 text-emerald-300 font-semibold hover:bg-slate-700 shrink-0"
                  >
                    {otpSentFor === "register" ? "Resend OTP" : "Send OTP"}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1">Email OTP Code</label>
                <input
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="6-digit OTP"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="text-slate-300 block mb-1">Create Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
                />
              </div>

              <button
                disabled={submittingAuth}
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 disabled:opacity-60"
              >
                {submittingAuth ? "Verifying OTP..." : "Verify OTP & Create Account"}
              </button>
            </form>
          )}

          {authScreen === "forgot" && (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 block mb-1">Registered Email Address</label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
                  />
                  <button
                    type="button"
                    disabled={submittingAuth}
                    onClick={handleSendForgotOtp}
                    className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 text-emerald-300 font-semibold hover:bg-slate-700 shrink-0"
                  >
                    {otpSentFor === "forgot" ? "Resend OTP" : "Send OTP"}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-slate-300 block mb-1">Email OTP Code</label>
                <input
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="6-digit OTP"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="text-slate-300 block mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  placeholder="Naya password (min 6 chars)"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
                />
              </div>

              <button
                disabled={submittingAuth}
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 disabled:opacity-60"
              >
                {submittingAuth ? "Updating Password..." : "Verify OTP & Change Password"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthScreen("login");
                  clearAuthMessages();
                }}
                className="w-full py-2 rounded-xl bg-slate-900 text-slate-300 hover:text-white border border-slate-800"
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

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateProfileDetails({
      nickname: profileNickInput,
      avatarId: profileAvatarInput,
      tradingStyle: profileStyleInput,
      goalTitle: profileGoalInput,
      goalProgressPct: profileGoalPctInput,
      drawdownAlertPct: profileDdAlertInput,
      publicReports: profilePublicReportsInput,
    });
    setBannerMsg(res.ok ? "Profile & Avatar save ho gaya!" : res.error || "Update failed");
  };

  const handleKycSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await submitKyc(kycForm);
    setBannerMsg(res.ok ? "KYC verified aur lock ho chuki hai." : res.error || "Error");
  };

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await topupWallet(Number(topupInr), couponInput);
    setBannerMsg(
      res.ok ? `Topup complete: ₹${res.finalInr} (+${res.bpCredited} BP)` : res.error || "Topup failed"
    );
  };

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview & Profile", icon: <Activity className="w-4 h-4" /> },
    { id: "trade", label: "Chart & Guard", icon: <Flame className="w-4 h-4" /> },
    { id: "competitions", label: "Competitions", icon: <Trophy className="w-4 h-4" /> },
    { id: "battles", label: "Friends & Battles", icon: <Swords className="w-4 h-4" /> },
    { id: "wallet", label: "Wallet & Coupons", icon: <Wallet className="w-4 h-4" /> },
    { id: "kyc", label: "KYC Lock", icon: <ShieldCheck className="w-4 h-4" /> },
    { id: "support", label: "Support Chat", icon: <MessageSquare className="w-4 h-4" /> },
    ...(isRootAdmin ? [{ id: "admin" as const, label: "Galaxy Admin", icon: <Crown className="w-4 h-4" /> }] : []),
  ];

  const totalMatches = me.wins + me.losses;
  const winRatePct = totalMatches > 0 ? Math.round((me.wins / totalMatches) * 100) : 0;
  const activeCompsCount = state.competitions.filter((c) => c.joinedIds.includes(me.userId)).length;
  const activeBattlesCount = state.battles.filter((b) => b.players.some((p) => p.userId === me.userId)).length;
  const clampedGoalPct = Math.max(0, Math.min(100, me.goalProgressPct || 0));
  const selectedAvatarMeta = getTraderAvatar(me.avatarId);

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0E131D]/95 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="BharatPips"
            className="h-16 sm:h-20 w-auto max-w-[260px] object-contain px-2 py-1 rounded-xl bg-[#131926] border border-slate-700/80 shadow-md"
          />
          <TraderAvatarBadge avatarId={me.avatarId} size="sm" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono font-semibold">
                Account #: {me.userId}
              </span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full border ${
                  me.kyc.status === "Verified"
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                }`}
              >
                KYC: {me.kyc.status}
              </span>
              {isRootAdmin && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Galaxy Root Admin
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">{authUser.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-900 p-1 border border-slate-800 text-xs">
            {(["practice", "competition", "battle"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-2.5 py-1 rounded-md capitalize transition ${
                  state.activeMode === m ? "bg-emerald-500 text-slate-950 font-semibold" : "text-slate-400 hover:text-white"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono font-semibold tabular-nums">
            <Coins className="w-4 h-4" />
            <span>{me.bpBalance.toLocaleString()} BP</span>
          </div>

          <button
            onClick={signOutUser}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white text-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {bannerMsg && (
        <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-slate-900 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
          <span>{bannerMsg}</span>
          <button onClick={() => setBannerMsg(null)} className="text-slate-400 hover:text-white ml-4">
            Close
          </button>
        </div>
      )}

      {state.activeLossPopup && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#131824] border border-rose-500/40 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                Discipline & Risk Mentor
              </span>
              <span className="text-xs font-mono text-slate-400">{me.userId}</span>
            </div>

            {state.activeLossPopup.ruleBreached && (
              <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200">
                <strong>Rule Breached:</strong> {state.activeLossPopup.ruleBreached}
              </div>
            )}

            <p className="text-sm leading-relaxed text-slate-100">{state.activeLossPopup.message}</p>

            <div className="flex gap-2.5 pt-1">
              <button
                onClick={() => {
                  dismissLossPopup();
                  setTab("overview");
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition"
              >
                Haan bhai, break leta hoon
              </button>
              <button
                onClick={dismissLossPopup}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 text-slate-200 font-medium text-xs hover:bg-slate-700 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row">
        <aside className="hidden md:flex md:w-60 shrink-0 flex-col border-r border-slate-800/80 bg-[#0D121B] p-3 gap-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-left transition ${
                tab === item.id
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </aside>

        <main className="flex-1 p-4 pb-20 md:pb-6 max-w-6xl w-full mx-auto space-y-5">
          {tab === "overview" && (
            <div className="space-y-5">
              {/* Hero Trader Identity Banner */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#151D2B] via-[#121722] to-[#0E131C] border border-slate-800 p-5 sm:p-6 shadow-xl">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                  <div className="flex items-start sm:items-center gap-4">
                    <TraderAvatarBadge avatarId={me.avatarId} size="lg" />
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{me.nickname}</h1>
                        <button
                          type="button"
                          onClick={handleCopyAccountId}
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/35 font-mono text-xs font-semibold hover:bg-indigo-500/25 transition"
                          title="Copy Account Number"
                        >
                          <span>#{me.userId}</span>
                          {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 font-medium">
                          {me.tradingStyle}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-400">
                        <span>{me.roleTitle}</span>
                        <span>•</span>
                        <span>Emblem: <strong className="text-slate-200">{selectedAvatarMeta.label}</strong></span>
                        <span>•</span>
                        <span>
                          Risk Alert: <strong className="font-mono text-amber-300">{me.drawdownAlertPct}%</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => toggleProfileLike(me.userId)}
                      className={`py-2.5 px-4 rounded-xl font-semibold text-xs inline-flex items-center gap-2 border transition ${
                        me.likedByMe
                          ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                          : "bg-slate-900/90 text-slate-200 border-slate-700 hover:border-rose-500/40"
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${me.likedByMe ? "fill-rose-400 text-rose-400" : ""}`} />
                      <span className="font-mono tabular-nums">Likes ({me.likes})</span>
                    </button>

                    <button
                      onClick={() => setTab("wallet")}
                      className="py-2.5 px-4 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition"
                    >
                      + Topup BP
                    </button>
                  </div>
                </div>

                {/* Goal Progress Strip */}
                <div className="mt-5 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/90 space-y-2">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
                      <Target className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{me.goalTitle || "Neeche Profile Settings mein apna Trading Goal set karein"}</span>
                    </span>
                    <span className="font-mono text-emerald-300 font-semibold tabular-nums">{clampedGoalPct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-300"
                      style={{ width: `${clampedGoalPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 6 Key Trader Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-3.5 rounded-2xl bg-[#131822] border border-slate-800">
                  <div className="text-[11px] text-slate-400">BP Balance</div>
                  <div className="text-base font-mono font-bold text-amber-300 tabular-nums mt-1">
                    {me.bpBalance.toLocaleString()} BP
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#131822] border border-slate-800">
                  <div className="text-[11px] text-slate-400">Wins / Losses</div>
                  <div className="text-base font-mono font-bold text-white tabular-nums mt-1">
                    {me.wins}W / {me.losses}L
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#131822] border border-slate-800">
                  <div className="text-[11px] text-slate-400">Win Rate</div>
                  <div className="text-base font-mono font-bold text-cyan-300 tabular-nums mt-1">{winRatePct}%</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#131822] border border-slate-800">
                  <div className="text-[11px] text-slate-400">Streak / Best</div>
                  <div className="text-base font-mono font-bold text-emerald-400 tabular-nums mt-1">
                    {me.streak} / {Math.max(me.streak, me.bestStreak)}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#131822] border border-slate-800">
                  <div className="text-[11px] text-slate-400">Active Arena</div>
                  <div className="text-base font-mono font-bold text-indigo-300 tabular-nums mt-1">
                    {activeCompsCount}C • {activeBattlesCount}B
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#131822] border border-slate-800">
                  <div className="text-[11px] text-slate-400">Profile Likes</div>
                  <div className="text-base font-mono font-bold text-rose-400 tabular-nums mt-1">{me.likes}</div>
                </div>
              </div>

              {/* Public Player Report (Weekly / Monthly) */}
              <div className="rounded-2xl bg-[#131822] border border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-400" />
                    <h2 className="text-sm font-bold text-white">Public Trader Performance Report</h2>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                        me.publicReports
                          ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                          : "bg-slate-800 text-slate-400 border-slate-700"
                      }`}
                    >
                      {me.publicReports ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {me.publicReports ? "Visible to Players" : "Private"}
                    </span>
                  </div>

                  <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setReportTab("weekly")}
                      className={`px-3 py-1 rounded-lg font-medium transition ${
                        reportTab === "weekly" ? "bg-emerald-500 text-slate-950 font-semibold" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Weekly Report
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTab("monthly")}
                      className={`px-3 py-1 rounded-lg font-medium transition ${
                        reportTab === "monthly" ? "bg-emerald-500 text-slate-950 font-semibold" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Monthly Report
                    </button>
                  </div>
                </div>

                {reportTab === "weekly" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-slate-400 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-400" /> This Week Record
                      </div>
                      <div className="text-sm font-mono font-bold text-white mt-1.5">
                        {me.wins} Wins • {me.losses} Losses
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-slate-400">Discipline Limit</div>
                      <div className="text-sm font-mono font-bold text-amber-300 mt-1.5">
                        Max {me.drawdownAlertPct}% Daily Drawdown
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-slate-400">Trading Style</div>
                      <div className="text-sm font-bold text-emerald-300 mt-1.5">{me.tradingStyle}</div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-slate-400">Monthly Consistency</div>
                      <div className="text-sm font-mono font-bold text-cyan-300 mt-1.5">{winRatePct}% Win Rate</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-slate-400">Peak Win Streak</div>
                      <div className="text-sm font-mono font-bold text-emerald-400 mt-1.5">
                        {Math.max(me.streak, me.bestStreak)} Streak
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-slate-400">Arenas Entered</div>
                      <div className="text-sm font-mono font-bold text-indigo-300 mt-1.5">
                        {activeCompsCount + activeBattlesCount} Total Events
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Customization + 40 Trader Logo Avatars */}
              <form onSubmit={handleProfileSave} className="rounded-2xl bg-[#131822] border border-slate-800 p-5 space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-400" /> Customize Trader Profile (#{me.userId})
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Apna Trader Logo Avatar, Nickname, Goal aur Report Privacy select karein.
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition"
                  >
                    Save Profile & Avatar
                  </button>
                </div>

                {/* 40 Trader Logo/Emblem Avatar Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium">Choose Trader Logo Avatar (40 Emblems)</span>
                    <span className="text-emerald-300 font-medium">
                      Selected: {getTraderAvatar(profileAvatarInput).label}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2 max-h-56 overflow-y-auto p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    {TRADER_AVATARS.map((av) => {
                      const active = profileAvatarInput === av.id;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => setProfileAvatarInput(av.id)}
                          title={av.label}
                          className={`group flex flex-col items-center justify-center p-2 rounded-xl border transition ${
                            active
                              ? "bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-400/40"
                              : "bg-slate-900/80 border-slate-800 hover:border-slate-600"
                          }`}
                        >
                          <div
                            className={`w-9 h-9 rounded-lg border ${av.ringClass} bg-gradient-to-br ${av.bgClass} flex items-center justify-center`}
                          >
                            <span className={av.iconColor}>{av.renderIcon("w-4 h-4")}</span>
                          </div>
                          <span className="text-[10px] text-slate-300 truncate w-full text-center mt-1">
                            {av.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Profile Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="text-slate-300 block mb-1">Nickname</label>
                    <input
                      value={profileNickInput}
                      onChange={(e) => setProfileNickInput(e.target.value)}
                      placeholder="Apna trader nickname"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-300 block mb-1">Trading Style</label>
                    <select
                      value={profileStyleInput}
                      onChange={(e) => setProfileStyleInput(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    >
                      <option value="Intraday">Intraday</option>
                      <option value="Scalper">Scalper</option>
                      <option value="Swing">Swing Trader</option>
                      <option value="Price Action">Price Action</option>
                      <option value="Risk First">Risk First</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-300 block mb-1">Drawdown Alert (%)</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      step="0.5"
                      value={profileDdAlertInput}
                      onChange={(e) => setProfileDdAlertInput(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-slate-300 block mb-1">Trading Goal</label>
                    <input
                      value={profileGoalInput}
                      onChange={(e) => setProfileGoalInput(e.target.value)}
                      placeholder="e.g. Zero overtrading & 5% weekly discipline"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-300 block mb-1">Goal Progress (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={profileGoalPctInput}
                      onChange={(e) => setProfileGoalPctInput(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs">
                  <div>
                    <div className="font-medium text-white">Show Weekly & Monthly Report to Other Players</div>
                    <div className="text-slate-400 text-[11px]">
                      On rakhne par friends aur leaderboard players aapka report dekh sakenge.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfilePublicReportsInput(!profilePublicReportsInput)}
                    className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                      profilePublicReportsInput
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-slate-800 text-slate-300 border border-slate-700"
                    }`}
                  >
                    {profilePublicReportsInput ? "Public (ON)" : "Private (OFF)"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {tab === "trade" && (
            <div className="rounded-2xl bg-[#131822] border border-slate-800 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">Chart & Risk Guard</h2>
                  <p className="text-xs text-slate-400">
                    Loss / rule breach hone par Hinglish mentor popup open hoga.
                  </p>
                </div>
                <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-emerald-300">
                  Drawdown Alert: {me.drawdownAlertPct}%
                </span>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={() => triggerLossCheck(me.drawdownAlertPct, `Daily Drawdown (${me.drawdownAlertPct}%) Breached`)}
                  className="px-4 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold text-xs hover:bg-rose-500/30"
                >
                  Trigger Drawdown Mentor Alert
                </button>
              </div>
            </div>
          )}

          {tab === "competitions" && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-white">Competitions</h2>
              {state.competitions.length === 0 ? (
                <div className="rounded-2xl bg-[#131822] border border-slate-800 p-5 text-xs text-slate-400">
                  Abhi koi live competition publish nahi hua hai.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {state.competitions.map((comp) => {
                    const joined = comp.joinedIds.includes(me.userId);
                    const waitlisted = comp.waitlistIds.includes(me.userId);
                    return (
                      <div key={comp.id} className="rounded-2xl bg-[#131822] border border-slate-800 p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-bold text-emerald-300">{comp.id}</span>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-amber-300">
                            {comp.status}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white">{comp.title}</h3>
                        <div className="text-xs text-slate-300 space-y-1 bg-slate-900/70 p-3 rounded-xl border border-slate-800/80">
                          <div>
                            <strong>Entry:</strong>{" "}
                            {comp.entryType === "Paid" ? `${comp.entryBp} BP` : `Free (Pass: ${comp.requiredPass || "Pass"})`} •{" "}
                            <strong>Prize Pool:</strong> {comp.prizePoolBp.toLocaleString()} BP
                          </div>
                          <div>
                            <strong>Seats:</strong> {comp.joinedIds.length} / {comp.maxEntries} Joined (Min {comp.minEntries}) •{" "}
                            <strong>Waitlist:</strong> {comp.waitlistIds.length}
                          </div>
                          <div>
                            <strong>Rules:</strong> Max Lev {comp.rules.maxLeverage}x • Daily DD {comp.rules.maxDailyDrawdownPct}% • Total DD{" "}
                            {comp.rules.maxTotalDrawdownPct}% • Target +{comp.rules.profitTargetPct}%
                          </div>
                          <div className="text-slate-400">
                            <strong>Tie-Breaker:</strong> {comp.tieBreakerRule}
                          </div>
                        </div>

                        <button
                          disabled={joined || waitlisted}
                          onClick={async () => {
                            const res = await joinCompetition(comp.id);
                            setBannerMsg(res.message);
                          }}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition ${
                            joined
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : waitlisted
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                          }`}
                        >
                          {joined ? "Joined" : waitlisted ? "Waitlisted" : "Join"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "battles" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#131822] border border-slate-800 p-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" /> Friends
                </h3>
                <div className="flex gap-2">
                  <input
                    value={friendQuery}
                    onChange={(e) => setFriendQuery(e.target.value)}
                    placeholder="Account # (e.g. BP002)"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                  />
                  <button
                    onClick={() => {
                      const res = sendFriendRequest(friendQuery);
                      setBannerMsg(res.message);
                      setFriendQuery("");
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs"
                  >
                    Add
                  </button>
                </div>

                {state.incomingRequests.map((reqId) => (
                  <div key={reqId} className="flex items-center justify-between p-2 rounded-lg bg-slate-900 text-xs">
                    <span>{reqId}</span>
                    <button
                      onClick={() => acceptFriendRequest(reqId)}
                      className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    >
                      Accept
                    </button>
                  </div>
                ))}

                <div className="space-y-1.5">
                  {state.friends.length === 0 ? (
                    <div className="text-xs text-slate-400">Friends: None yet</div>
                  ) : (
                    state.friends.map((fid) => {
                      const fUser = state.users[fid];
                      return (
                        <div key={fid} className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                          <TraderAvatarBadge avatarId={fUser?.avatarId} size="sm" />
                          <div>
                            <div className="font-semibold text-white">{fUser?.nickname || fid}</div>
                            <div className="text-[11px] font-mono text-slate-400">#{fid}</div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 space-y-4">
                <div className="rounded-2xl bg-[#131822] border border-slate-800 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">Create Private Battle (2 to Max 10 • % P&L Only)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      value={battleTitle}
                      onChange={(e) => setBattleTitle(e.target.value)}
                      placeholder="Battle Title"
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={2}
                      max={10}
                      value={battleMax}
                      onChange={(e) => setBattleMax(Number(e.target.value))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                    />
                    <input
                      type="number"
                      min={100}
                      step={100}
                      value={battleCap}
                      onChange={(e) => setBattleCap(Number(e.target.value))}
                      className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <button
                    onClick={async () => {
                      const res = await createPrivateBattle(battleTitle, battleMax, battleCap, state.friends);
                      setBannerMsg(res.message);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
                  >
                    Create Battle Room
                  </button>
                </div>

                {state.battles.map((room) => (
                  <div key={room.roomId} className="rounded-2xl bg-[#131822] border border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <span className="text-xs font-mono font-bold text-indigo-300">{room.roomId}</span>
                        <h4 className="text-sm font-bold text-white">{room.title}</h4>
                      </div>
                      <span className="text-xs font-mono text-slate-400">
                        {room.players.length}/{room.maxPlayers} • Cap: {room.startingCapitalBp.toLocaleString()} BP
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {[...room.players]
                        .sort((a, b) => b.pnlPct - a.pnlPct)
                        .map((p, idx) => (
                          <div
                            key={p.userId}
                            className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-xs"
                          >
                            <span className="flex items-center gap-2">
                              <TraderAvatarBadge avatarId={state.users[p.userId]?.avatarId} size="sm" />
                              <span>
                                #{idx + 1} <strong className="font-mono">{p.userId}</strong> ({p.nickname})
                              </span>
                            </span>
                            <span className="font-mono font-bold tabular-nums text-emerald-400">
                              {p.pnlPct >= 0 ? `+${p.pnlPct}% P&L` : `${p.pnlPct}% P&L`}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "wallet" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <form onSubmit={handleTopup} className="rounded-2xl bg-[#131822] border border-slate-800 p-5 space-y-3">
                <h2 className="text-base font-bold text-white">Wallet Topup & Coupon</h2>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Amount (INR ₹)</label>
                  <input
                    type="number"
                    min={50}
                    value={topupInr}
                    onChange={(e) => setTopupInr(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Coupon Code</label>
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white uppercase font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
                >
                  Topup BP
                </button>
              </form>

              <div className="rounded-2xl bg-[#131822] border border-slate-800 p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Wallet Ledger ({me.userId})</h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {(state.walletLedger[me.userId] || []).length === 0 ? (
                    <div className="text-xs text-slate-400">No transactions yet.</div>
                  ) : (
                    (state.walletLedger[me.userId] || []).map((tx) => (
                      <div key={tx.id} className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs flex justify-between">
                        <div>
                          <div className="font-semibold text-white">{tx.note}</div>
                          <div className="text-[11px] text-slate-400">{tx.timestamp}</div>
                        </div>
                        <div className={`font-mono font-bold tabular-nums ${tx.amountBp >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {tx.amountBp >= 0 ? `+${tx.amountBp} BP` : `${tx.amountBp} BP`}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === "kyc" && (
            <form onSubmit={handleKycSubmit} className="rounded-2xl bg-[#131822] border border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" /> KYC ({me.userId})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Verify hote hi Aadhaar, PAN aur Email ID lock ho jayenge.
                  </p>
                </div>
                {me.kyc.locked && (
                  <span className="text-xs px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Locked
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-300 block mb-1">Full Name (Mandatory)</label>
                  <input
                    disabled={me.kyc.locked}
                    value={kycForm.fullName}
                    onChange={(e) => setKycForm({ ...kycForm, fullName: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Aadhaar Number (Mandatory)</label>
                  <input
                    disabled={me.kyc.locked}
                    value={kycForm.aadhaarNumber}
                    onChange={(e) => setKycForm({ ...kycForm, aadhaarNumber: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">PAN Card Number (Mandatory)</label>
                  <input
                    disabled={me.kyc.locked}
                    value={kycForm.panNumber}
                    onChange={(e) => setKycForm({ ...kycForm, panNumber: e.target.value.toUpperCase() })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 uppercase font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Email ID (Mandatory)</label>
                  <input
                    disabled={me.kyc.locked}
                    value={kycForm.email}
                    onChange={(e) => setKycForm({ ...kycForm, email: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Mobile & City/State</label>
                  <input
                    disabled={me.kyc.locked}
                    value={kycForm.cityState}
                    onChange={(e) => setKycForm({ ...kycForm, cityState: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1">Instagram ID (Optional)</label>
                  <input
                    disabled={me.kyc.locked}
                    value={kycForm.instagramId}
                    onChange={(e) => setKycForm({ ...kycForm, instagramId: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                <strong>Note:</strong> Sabhi proof aur details real daalein taaki future prizes aur rewards mein koi dikkat na aaye.
              </div>

              {!me.kyc.locked && (
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
                >
                  Verify & Lock KYC
                </button>
              )}
            </form>
          )}

          {tab === "support" && (
            <div className="rounded-2xl bg-[#131822] border border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">Support Chat ({rootAdminEmail})</h2>
                  <p className="text-xs text-slate-400">Limit: 10 messages / 4 hours.</p>
                </div>
                <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-emerald-300 tabular-nums">
                  {remaining4h} / 10 left in 4h
                </span>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                {myThread.length === 0 ? (
                  <div className="text-xs text-slate-500">No messages yet.</div>
                ) : (
                  myThread.map((m) => (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded-xl text-xs max-w-lg ${
                        m.senderRole === "admin"
                          ? "bg-indigo-500/15 border border-indigo-500/30 text-indigo-100"
                          : "bg-emerald-500/15 border border-emerald-500/30 text-emerald-100 ml-auto"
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
                  placeholder="Write message..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
                <button
                  onClick={async () => {
                    const res = await sendSupportMessage(me.userId, false, chatInput);
                    if (!res.ok) setBannerMsg(res.error || "Limit reached");
                    else setChatInput("");
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs"
                >
                  Send
                </button>
              </div>
            </div>
          )}

          {tab === "admin" && isRootAdmin && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#131822] border border-amber-500/30 p-4 flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-400" /> Galaxy Admin
                  </h2>
                  <p className="text-xs text-slate-400">Root: {rootAdminEmail}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#131822] border border-slate-800 p-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-emerald-400" /> Create Coupon (₹ or % + Validity + Limits)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <input
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    placeholder="Coupon Code"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <select
                    value={newDiscType}
                    onChange={(e) => setNewDiscType(e.target.value as "FLAT_INR" | "PERCENT")}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
                  >
                    <option value="PERCENT">Percent (%)</option>
                    <option value="FLAT_INR">Flat Rupees (₹)</option>
                  </select>
                  <input
                    type="number"
                    value={newDiscVal}
                    onChange={(e) => setNewDiscVal(Number(e.target.value))}
                    placeholder="Discount"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    value={newMinInr}
                    onChange={(e) => setNewMinInr(Number(e.target.value))}
                    placeholder="Min INR"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="date"
                    value={newValidUntil}
                    onChange={(e) => setNewValidUntil(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    value={newMaxUses}
                    onChange={(e) => setNewMaxUses(Number(e.target.value))}
                    placeholder="Max Total Uses"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    value={newPerUser}
                    onChange={(e) => setNewPerUser(Number(e.target.value))}
                    placeholder="Per User Limit"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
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
                      setBannerMsg(`Coupon ${newCode} saved.`);
                    }}
                    className="rounded-xl bg-emerald-500 text-slate-950 font-semibold px-3 py-2"
                  >
                    Save Coupon
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#131822] border border-slate-800 p-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" /> Publish Competition & Lifecycle
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <input
                    value={compTitle}
                    onChange={(e) => setCompTitle(e.target.value)}
                    placeholder="Competition Title"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 col-span-2"
                  />
                  <select
                    value={compEntryType}
                    onChange={(e) => setCompEntryType(e.target.value as "Paid" | "FreeWithPass")}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
                  >
                    <option value="Paid">Paid (BP)</option>
                    <option value="FreeWithPass">Free + Pass</option>
                  </select>
                  <input
                    type="number"
                    value={compEntryBp}
                    onChange={(e) => setCompEntryBp(Number(e.target.value))}
                    placeholder="Entry BP"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    value={compPass}
                    onChange={(e) => setCompPass(e.target.value)}
                    placeholder="Pass Code"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    value={compPrizeBp}
                    onChange={(e) => setCompPrizeBp(Number(e.target.value))}
                    placeholder="Prize Pool BP"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    value={compMaxSeats}
                    onChange={(e) => setCompMaxSeats(Number(e.target.value))}
                    placeholder="Max Seats"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    value={compMinSeats}
                    onChange={(e) => setCompMinSeats(Number(e.target.value))}
                    placeholder="Min Seats"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    value={compDailyDd}
                    onChange={(e) => setCompDailyDd(Number(e.target.value))}
                    placeholder="Daily DD %"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    value={compTotalDd}
                    onChange={(e) => setCompTotalDd(Number(e.target.value))}
                    placeholder="Total DD %"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono"
                  />
                  <button
                    onClick={async () => {
                      if (!compTitle.trim()) return;
                      await createCompetition({
                        title: compTitle,
                        status: "Open",
                        entryType: compEntryType,
                        entryBp: compEntryType === "Paid" ? compEntryBp : 0,
                        requiredPass: compEntryType === "FreeWithPass" ? compPass : undefined,
                        prizePoolBp: compPrizeBp,
                        maxEntries: compMaxSeats,
                        minEntries: compMinSeats,
                        startAt: "2026-12-16 14:30 IST",
                        endAt: "2026-12-18 22:00 IST",
                        rules: {
                          maxLeverage: 15,
                          maxDailyDrawdownPct: compDailyDd,
                          maxTotalDrawdownPct: compTotalDd,
                          minTradingDays: 2,
                          profitTargetPct: 10,
                        },
                        tieBreakerRule: "Higher % P&L -> Lower Drawdown",
                      });
                      setBannerMsg("Competition published.");
                    }}
                    className="col-span-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold px-3 py-2"
                  >
                    Publish Competition
                  </button>
                </div>

                {state.competitions.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <strong className="font-mono">{c.id}</strong> • {c.title} • Seats: {c.joinedIds.length}/{c.maxEntries} • Status:{" "}
                      <span className="text-amber-300">{c.status}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(["Open", "Live", "Freeze", "Settled", "Cancelled"] as CompetitionStatus[]).map((st) => (
                        <button
                          key={st}
                          onClick={async () => {
                            const r = await transitionCompetitionStatus(c.id, st);
                            setBannerMsg(r.message);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#131822] border border-slate-800 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-400" /> KYC Lookup By Account #
                  </h3>
                  <input
                    value={kycLookupId}
                    onChange={(e) => setKycLookupId(e.target.value.toUpperCase())}
                    placeholder="BP001"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                  />
                  {state.users[kycLookupId] ? (
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
                      <div><strong>Account #:</strong> <span className="font-mono">{state.users[kycLookupId].userId}</span></div>
                      <div><strong>Name:</strong> {state.users[kycLookupId].kyc.fullName || "—"}</div>
                      <div><strong>Aadhaar:</strong> <span className="font-mono">{state.users[kycLookupId].kyc.aadhaarNumber || "—"}</span></div>
                      <div><strong>PAN:</strong> <span className="font-mono">{state.users[kycLookupId].kyc.panNumber || "—"}</span></div>
                      <div><strong>Email:</strong> {state.users[kycLookupId].kyc.email || "—"}</div>
                      <div><strong>Instagram:</strong> {state.users[kycLookupId].kyc.instagramId || "—"}</div>
                      <div><strong>Status:</strong> {state.users[kycLookupId].kyc.status}</div>
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => adminSetKycStatus(kycLookupId, "Verified")}
                          className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        >
                          Verify & Lock
                        </button>
                        <button
                          onClick={() => adminSetKycStatus(kycLookupId, "Needs Fix", "Real proof submit karein.")}
                          className="px-3 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        >
                          Needs Fix
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400">No account found for {kycLookupId}.</div>
                  )}
                </div>

                <div className="rounded-2xl bg-[#131822] border border-slate-800 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">Admin Support Thread (Unlimited)</h3>
                    <select
                      value={adminSelectedThreadUser}
                      onChange={(e) => setAdminSelectedThreadUser(e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-mono"
                    >
                      {Object.keys(state.users).map((uid) => (
                        <option key={uid} value={uid}>
                          {uid}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs">
                    {adminThread.length === 0 ? (
                      <div className="text-slate-500">No messages.</div>
                    ) : (
                      adminThread.map((m) => (
                        <div key={m.id} className="p-2 rounded-lg bg-slate-900">
                          <strong>{m.senderRole === "admin" ? "Admin" : m.senderId}:</strong> {m.text}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex gap-2 text-xs">
                    <input
                      value={adminReplyInput}
                      onChange={(e) => setAdminReplyInput(e.target.value)}
                      placeholder="Admin reply..."
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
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

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0E131D]/95 backdrop-blur border-t border-slate-800 flex justify-around py-2 text-[11px]">
        <button onClick={() => setTab("overview")} className="flex flex-col items-center gap-0.5 text-slate-300">
          <CheckCircle2 className="w-4 h-4" />
          <span>Home</span>
        </button>
        <button onClick={() => setTab("competitions")} className="flex flex-col items-center gap-0.5 text-slate-300">
          <Trophy className="w-4 h-4" />
          <span>Compete</span>
        </button>
        <button onClick={() => setTab("battles")} className="flex flex-col items-center gap-0.5 text-slate-300">
          <Swords className="w-4 h-4" />
          <span>Battles</span>
        </button>
        <button onClick={() => setTab("wallet")} className="flex flex-col items-center gap-0.5 text-slate-300">
          <Wallet className="w-4 h-4" />
          <span>Wallet</span>
        </button>
        {isRootAdmin && (
          <button onClick={() => setTab("admin")} className="flex flex-col items-center gap-0.5 text-amber-300">
            <Crown className="w-4 h-4" />
            <span>Admin</span>
          </button>
        )}
      </nav>
    </div>
  );
}
