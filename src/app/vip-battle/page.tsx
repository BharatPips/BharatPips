"use client";

import React, { useEffect, useState } from "react";
import { AdminBuilder, type AuditEntry } from "@/components/vip-battle/AdminBuilder";
import { TraderCockpit, type TraderRow } from "@/components/vip-battle/TraderCockpit";
import { SpectatorBoard, type SpectatorRow } from "@/components/vip-battle/SpectatorBoard";
import { BattleChatDrawer, type BattleMessage, type ChatRole } from "@/components/vip-battle/BattleChatDrawer";

const OWNER_IDS = new Set(["BP001"]);
const OWNER_EMAILS = new Set(["bharatpipsofficial@gmail.com"]);

const RULE_TEMPLATES = {
  SCALP_VIP: {
    label: "Scalp VIP (Fast)",
    leverage: 100,
    maxDrawdownPct: 8,
    dailyLossLimitPct: 4,
    minLot: 0.05,
    maxLot: 15,
    maxOpenPositions: 12,
    marginCallPct: 80,
    stopOutPct: 50,
    durationMinutes: 60,
    seatCap: 30,
    symbols: ["XAUUSD", "XAGUSD", "BTCUSD", "ETHUSD"],
  },
  PROP_CHALLENGE: {
    label: "Prop Funded Rules",
    leverage: 30,
    maxDrawdownPct: 10,
    dailyLossLimitPct: 5,
    minLot: 0.01,
    maxLot: 5,
    maxOpenPositions: 6,
    marginCallPct: 85,
    stopOutPct: 60,
    durationMinutes: 1440,
    seatCap: 50,
    symbols: ["XAUUSD", "EURUSD", "GBPUSD", "BTCUSD"],
  },
  ULTRA_LEVERAGE: {
    label: "High Volatility Arena",
    leverage: 200,
    maxDrawdownPct: 15,
    dailyLossLimitPct: 8,
    minLot: 0.1,
    maxLot: 25,
    maxOpenPositions: 20,
    marginCallPct: 75,
    stopOutPct: 40,
    durationMinutes: 180,
    seatCap: 100,
    symbols: ["BTCUSD", "ETHUSD", "US30", "NAS100", "XAUUSD"],
  },
  SAFE_SWING: {
    label: "Conservative Swing",
    leverage: 10,
    maxDrawdownPct: 6,
    dailyLossLimitPct: 3,
    minLot: 0.01,
    maxLot: 2,
    maxOpenPositions: 4,
    marginCallPct: 90,
    stopOutPct: 70,
    durationMinutes: 4320,
    seatCap: 20,
    symbols: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
  },
} as const;

const LEVERAGE_PRESETS = [1, 5, 10, 20, 30, 50, 100, 200, 500];
const ALL_SYMBOLS = ["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD", "EURUSD", "GBPUSD", "USDJPY", "US30", "NAS100"];

interface BattleSummary {
  id: string;
  battle_code?: string;
  title: string;
  status: "LOBBY" | "LIVE" | "PAUSED" | "LOCKING" | "ENDED";
  visibility?: string;
  rule_template?: string;
  seat_cap: number;
  leverage?: number;
  max_leverage?: number;
  max_drawdown_pct?: number;
  duration_minutes?: number;
  symbols: string[];
  starting_capital_inr: number;
}

type BattleView = "JOIN" | "ADMIN" | "TRADER" | "SPECTATOR";

function genPass(prefix: string) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${code}`;
}

export default function VipBattlePage({
  currentUserId = "BP001",
  currentUserEmail = "bharatpipsofficial@gmail.com",
}: {
  currentUserId?: string;
  currentUserEmail?: string;
}) {
  const cleanId = currentUserId.replace(/^#/, "").toUpperCase();
  const isOwnerAdmin = OWNER_IDS.has(cleanId) || OWNER_EMAILS.has(currentUserEmail.trim().toLowerCase());

  const [battles, setBattles] = useState<BattleSummary[]>([]);
  const [battleId, setBattleId] = useState<string>("");
  const [view, setView] = useState<BattleView>("JOIN");
  const [activeRole, setActiveRole] = useState<ChatRole>("SPECTATOR");
  const [passcode, setPasscode] = useState("");
  const [nickname, setNickname] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Full Admin Builder State
  const [ruleTemplate, setRuleTemplate] = useState<string>("SCALP_VIP");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [traderPass, setTraderPass] = useState(() => genPass("TRD"));
  const [spectatorPass, setSpectatorPass] = useState(() => genPass("SPC"));
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [seatCap, setSeatCap] = useState(30);
  const [spectatorCap, setSpectatorCap] = useState(200);
  const [startingCapitalInr, setStartingCapitalInr] = useState(100000);
  const [leverage, setLeverage] = useState(100);
  const [maxDrawdownPct, setMaxDrawdownPct] = useState(8);
  const [dailyLossLimitPct, setDailyLossLimitPct] = useState(4);
  const [minLot, setMinLot] = useState(0.05);
  const [maxLot, setMaxLot] = useState(15);
  const [maxOpenPositions, setMaxOpenPositions] = useState(12);
  const [marginCallPct, setMarginCallPct] = useState(80);
  const [stopOutPct, setStopOutPct] = useState(50);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [entryFeeInr, setEntryFeeInr] = useState(0);
  const [prizePoolInr, setPrizePoolInr] = useState(0);
  const [allowHedging, setAllowHedging] = useState(true);
  const [allowChatTraders, setAllowChatTraders] = useState(true);
  const [allowChatSpectators, setAllowChatSpectators] = useState(true);
  const [hideLiveTrades, setHideLiveTrades] = useState(true);
  const [symbols, setSymbols] = useState<string[]>(["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"]);

  const [joinedCount, setJoinedCount] = useState(0);
  const [watchersCount, setWatchersCount] = useState(0);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [rankBoard, setRankBoard] = useState<TraderRow[]>([]);
  const [spectatorRows, setSpectatorRows] = useState<SpectatorRow[]>([]);
  const [balanceInr, setBalanceInr] = useState(0);
  const [equityInr, setEquityInr] = useState(0);
  const [usedMarginInr, setUsedMarginInr] = useState(0);
  const [messages, setMessages] = useState<BattleMessage[]>([]);

  const selectedBattle = battles.find((b) => b.id === battleId) ?? null;

  function applyTemplate(key: keyof typeof RULE_TEMPLATES) {
    const t = RULE_TEMPLATES[key];
    setRuleTemplate(key);
    setLeverage(t.leverage);
    setMaxDrawdownPct(t.maxDrawdownPct);
    setDailyLossLimitPct(t.dailyLossLimitPct);
    setMinLot(t.minLot);
    setMaxLot(t.maxLot);
    setMaxOpenPositions(t.maxOpenPositions);
    setMarginCallPct(t.marginCallPct);
    setStopOutPct(t.stopOutPct);
    setDurationMinutes(t.durationMinutes);
    setSeatCap(t.seatCap);
    setSymbols([...t.symbols]);
    setStatusMsg(`Template applied: ${t.label}`);
  }

  async function loadBattles() {
    setErrorMsg(null);
    const res = await fetch("/api/vip-battle/battles", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "BATTLES_QUERY_FAILED");
      return;
    }
    const list: BattleSummary[] = Array.isArray(data.battles) ? data.battles : [];
    setBattles(list);
    if (list.length && !battleId) setBattleId(list[0].id);
  }

  async function loadRoomData(targetId: string) {
    if (!targetId) return;
    const [chatRes, specRes] = await Promise.all([
      fetch(`/api/vip-battle/social?battleId=${encodeURIComponent(targetId)}`, { cache: "no-store" }),
      fetch(`/api/vip-battle/spectator?battleId=${encodeURIComponent(targetId)}&lastSyncMs=${Date.now()}`, { cache: "no-store" }),
    ]);

    if (chatRes.ok) {
      const chatData = await chatRes.json();
      const mapped: BattleMessage[] = (chatData.messages ?? []).map((m: Record<string, string>) => {
        const role = (["ADMIN", "TRADER", "SPECTATOR"].includes(m.sender_role) ? m.sender_role : "SPECTATOR") as ChatRole;
        const uid = m.sender_user_id || cleanId;
        const nick = m.sender_nickname || uid;
        return {
          id: m.id,
          fixedId: uid,
          nickname: nick,
          role,
          text: m.body,
          time: new Date(m.created_at || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          profile: { fixedId: uid, nickname: nick, role, bio: "", battlesPlayed: 0, wins: 0, bestRank: 999, biggestComebackPct: 0 },
        };
      });
      setMessages(mapped);
    }

    if (specRes.ok) {
      const specData = await specRes.json();
      const board = Array.isArray(specData.board) ? specData.board : [];
      setWatchersCount(Number(specData.watchersCount ?? 0));
      setJoinedCount(board.length);
      setSpectatorRows(
        board.map((r: Record<string, unknown>, idx: number) => ({
          rank: idx + 1,
          userId: String(r.userId ?? ""),
          handle: String(r.handle ?? ""),
          equityInr: Number(r.equityInr ?? 0),
          returnPct: Number(r.returnPct ?? 0),
          status: (r.status as SpectatorRow["status"]) || "ACTIVE",
        }))
      );
      setRankBoard(
        board.map((r: Record<string, unknown>, idx: number) => ({
          rank: idx + 1,
          handle: String(r.handle ?? ""),
          returnPct: Number(r.returnPct ?? 0),
          status: (r.status as TraderRow["status"]) || "ACTIVE",
          isMe: String(r.userId ?? "") === cleanId,
        }))
      );
      const mine = board.find((r: Record<string, unknown>) => String(r.userId ?? "") === cleanId);
      if (mine) {
        const eq = Number(mine.equityInr ?? 0);
        setBalanceInr(eq);
        setEquityInr(eq);
        setUsedMarginInr(0);
      }
    }
  }

  useEffect(() => {
    loadBattles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!battleId) return;
    loadRoomData(battleId);
    const t = setInterval(() => loadRoomData(battleId), 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleId]);

  async function handleCreateBattle(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch("/api/vip-battle/battles", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
      },
      body: JSON.stringify({
        title,
        description,
        ruleTemplate,
        visibility,
        traderPass,
        spectatorPass,
        seatCap,
        spectatorCap,
        startingCapitalInr,
        leverage,
        maxDrawdownPct,
        dailyLossLimitPct,
        minLot,
        maxLot,
        maxOpenPositions,
        marginCallPct,
        stopOutPct,
        durationMinutes,
        entryFeeInr,
        prizePoolInr,
        allowHedging,
        allowChatTraders,
        allowChatSpectators,
        hideLiveTrades,
        symbols,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "BATTLE_CREATE_FAILED");
      return;
    }
    setStatusMsg(`Published: ${data.battle.title} (${data.battle.battle_code || data.battle.id}) — Trader: ${traderPass} | Spectator: ${spectatorPass}`);
    setBattleId(data.battle.id);
    await loadBattles();
  }

  async function handleJoin(role: "TRADER" | "SPECTATOR") {
    setStatusMsg(null);
    setErrorMsg(null);
    if (!battleId) {
      setErrorMsg("Select a battle first.");
      return;
    }
    const res = await fetch("/api/vip-battle/join", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
      },
      body: JSON.stringify({ battleId, passcode: passcode.trim(), nickname: nickname.trim(), requestedRole: role }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Join failed.");
      return;
    }
    setActiveRole(role);
    setView(role);
    setStatusMsg(data.duplicateNicknameWarning ? `Joined as ${role} (duplicate nickname).` : `Joined as ${role}.`);
    await loadRoomData(battleId);
  }

  async function handleSaveRules() {
    if (!battleId) return;
    await handleAdminAction("UPDATE_RULES", {
      title,
      description,
      visibility,
      seatCap,
      spectatorCap,
      startingCapitalInr,
      leverage,
      maxDrawdownPct,
      dailyLossLimitPct,
      minLot,
      maxLot,
      maxOpenPositions,
      marginCallPct,
      stopOutPct,
      durationMinutes,
      entryFeeInr,
      prizePoolInr,
      allowHedging,
      allowChatTraders,
      allowChatSpectators,
      hideLiveTrades,
    });
  }

  async function handleDeleteBattle(targetId: string) {
    if (!targetId) return;
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch("/api/vip-battle/admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
      },
      body: JSON.stringify({ action: "DELETE", battleId: targetId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Delete failed.");
      return;
    }
    setStatusMsg("Battle archived and deleted from DB.");
    const nextList = battles.filter((b) => b.id !== targetId);
    setBattles(nextList);
    setBattleId(nextList[0]?.id ?? "");
  }

  async function handleAdminAction(action: string, payload?: Record<string, unknown>) {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!battleId) return;
    const res = await fetch("/api/vip-battle/admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
      },
      body: JSON.stringify({ action, battleId, payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Admin action rejected.");
      return;
    }
    setAuditLogs((prev) => [{ id: String(Date.now()), action, actorId: cleanId, time: new Date().toLocaleTimeString() }, ...prev]);
    setStatusMsg(`Admin action applied: ${action}`);
    await loadBattles();
    await loadRoomData(battleId);
  }

  async function handleSend(text: string) {
    setErrorMsg(null);
    if (!battleId) return;
    const role: ChatRole = view === "ADMIN" && isOwnerAdmin ? "ADMIN" : activeRole;
    const res = await fetch("/api/vip-battle/social", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
        "x-bp-role": role,
      },
      body: JSON.stringify({ battleId, message: text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Chat message rejected.");
      return;
    }
    await loadRoomData(battleId);
  }

  const tabs: BattleView[] = ["JOIN", ...(isOwnerAdmin ? (["ADMIN"] as const) : []), "TRADER", "SPECTATOR"];

  return (
    <main className="mx-auto max-w-7xl space-y-4 p-4 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0E131B] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-base font-bold text-cyan-300">BharatPips · VIP Trading Battle</h1>
          <select
            value={battleId}
            onChange={(e) => setBattleId(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-1.5 text-xs text-slate-100"
          >
            {!battles.length && <option value="">No battles in DB</option>}
            {battles.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title} · {b.visibility || "PUBLIC"} ({b.status})
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2 text-xs">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setView(tab)}
              className={`rounded-lg px-3 py-1.5 font-semibold ${view === tab ? "bg-cyan-400 text-slate-950" : "border border-white/15"}`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-2 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-2 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      {view === "JOIN" && (
        <div className="mx-auto max-w-md space-y-3 rounded-2xl border border-white/10 bg-[#0E131B] p-5">
          <p className="font-mono text-xs text-cyan-300">Fixed Account ID: {cleanId}</p>
          <h2 className="text-lg font-semibold">Enter Pass & Nickname</h2>
          <input
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Trader or Spectator Passcode"
            className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm"
          />
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Display Nickname (2-24 chars)"
            className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => handleJoin("TRADER")} className="rounded-lg bg-emerald-400 py-2 text-xs font-bold text-slate-950">
              Join as Trader
            </button>
            <button type="button" onClick={() => handleJoin("SPECTATOR")} className="rounded-lg bg-purple-400 py-2 text-xs font-bold text-slate-950">
              Join as Spectator
            </button>
          </div>
        </div>
      )}

      {view === "ADMIN" && isOwnerAdmin && (
        <div className="space-y-4">
          <form onSubmit={handleCreateBattle} className="space-y-4 rounded-2xl border border-white/10 bg-[#0E131B] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-cyan-300">Pro VIP Battle Builder (Templates + Rules + Passcodes)</h2>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(RULE_TEMPLATES) as Array<keyof typeof RULE_TEMPLATES>).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => applyTemplate(k)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      ruleTemplate === k ? "bg-amber-400 text-slate-950" : "border border-white/15 text-slate-200"
                    }`}
                  >
                    {RULE_TEMPLATES[k].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Battle Title</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. BharatPips Gold Arena" className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>

              <label className="space-y-1 text-xs">
                <span className="flex items-center justify-between text-slate-400">
                  <span>Trader Passcode</span>
                  <button type="button" onClick={() => setTraderPass(genPass("TRD"))} className="text-cyan-300 underline">Auto</button>
                </span>
                <input value={traderPass} onChange={(e) => setTraderPass(e.target.value)} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 font-mono text-sm" />
              </label>

              <label className="space-y-1 text-xs">
                <span className="flex items-center justify-between text-slate-400">
                  <span>Spectator Passcode</span>
                  <button type="button" onClick={() => setSpectatorPass(genPass("SPC"))} className="text-purple-300 underline">Auto</button>
                </span>
                <input value={spectatorPass} onChange={(e) => setSpectatorPass(e.target.value)} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 font-mono text-sm" />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Battle Description / Announcement</span>
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Rules, timing, settlement notes..." className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
            </label>

            <div className="space-y-1.5 text-xs">
              <span className="text-slate-400">Leverage Presets (1x – 500x)</span>
              <div className="flex flex-wrap gap-1.5">
                {LEVERAGE_PRESETS.map((lev) => (
                  <button
                    key={lev}
                    type="button"
                    onClick={() => setLeverage(lev)}
                    className={`rounded-md px-2.5 py-1 font-mono ${leverage === lev ? "bg-cyan-400 font-bold text-slate-950" : "border border-white/15"}`}
                  >
                    {lev}x
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Visibility</span>
                <select value={visibility} onChange={(e) => setVisibility(e.target.value as "PUBLIC" | "PRIVATE")} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm">
                  <option value="PUBLIC">PUBLIC (Lobby)</option>
                  <option value="PRIVATE">PRIVATE (Invite/Pass)</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Trader Seat Cap</span>
                <input type="number" value={seatCap} onChange={(e) => setSeatCap(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Spectator Cap</span>
                <input type="number" value={spectatorCap} onChange={(e) => setSpectatorCap(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Duration (mins)</span>
                <input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Starting Capital (INR)</span>
                <input type="number" value={startingCapitalInr} onChange={(e) => setStartingCapitalInr(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Max Leverage (x)</span>
                <input type="number" value={leverage} onChange={(e) => setLeverage(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Max Drawdown (%)</span>
                <input type="number" value={maxDrawdownPct} onChange={(e) => setMaxDrawdownPct(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Daily Loss Limit (%)</span>
                <input type="number" value={dailyLossLimitPct} onChange={(e) => setDailyLossLimitPct(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Min Lot</span>
                <input type="number" step="0.01" value={minLot} onChange={(e) => setMinLot(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Max Lot</span>
                <input type="number" step="0.01" value={maxLot} onChange={(e) => setMaxLot(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Max Open Positions</span>
                <input type="number" value={maxOpenPositions} onChange={(e) => setMaxOpenPositions(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Margin Call / Stop-Out %</span>
                <div className="grid grid-cols-2 gap-1">
                  <input type="number" value={marginCallPct} onChange={(e) => setMarginCallPct(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-2 py-2 text-sm" />
                  <input type="number" value={stopOutPct} onChange={(e) => setStopOutPct(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-2 py-2 text-sm" />
                </div>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Entry Fee (INR)</span>
                <input type="number" value={entryFeeInr} onChange={(e) => setEntryFeeInr(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Prize Pool (INR)</span>
                <input type="number" value={prizePoolInr} onChange={(e) => setPrizePoolInr(Number(e.target.value))} className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm" />
              </label>
            </div>

            <div className="space-y-1.5 text-xs">
              <span className="text-slate-400">Allowed Symbols</span>
              <div className="flex flex-wrap gap-1.5">
                {ALL_SYMBOLS.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setSymbols((prev) => (prev.includes(sym) ? prev.filter((x) => x !== sym) : [...prev, sym]))}
                    className={`rounded-md px-2.5 py-1 font-mono ${symbols.includes(sym) ? "bg-emerald-400 font-bold text-slate-950" : "border border-white/15"}`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={allowHedging} onChange={(e) => setAllowHedging(e.target.checked)} />
                Allow Hedging
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={allowChatTraders} onChange={(e) => setAllowChatTraders(e.target.checked)} />
                Trader Room Chat
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={allowChatSpectators} onChange={(e) => setAllowChatSpectators(e.target.checked)} />
                Spectator Room Chat
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={hideLiveTrades} onChange={(e) => setHideLiveTrades(e.target.checked)} />
                Hide Live Trades (Anti-Copy)
              </label>
            </div>

            <button type="submit" className="w-full rounded-lg bg-emerald-400 py-2.5 text-xs font-bold text-slate-950">
              Publish Battle to DB
            </button>
          </form>

          <div className="rounded-2xl border border-white/10 bg-[#0E131B] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-cyan-300">Manage Battles (DB)</h3>
              <div className="flex flex-wrap gap-2 text-xs">
                <button type="button" onClick={handleSaveRules} className="rounded-lg bg-cyan-400 px-3 py-1.5 font-bold text-slate-950">
                  Save Rules to DB
                </button>
                <button type="button" onClick={() => handleAdminAction("ROTATE_PASS", { traderPass, spectatorPass })} className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950">
                  Rotate Passcodes
                </button>
                {battleId && (
                  <button type="button" onClick={() => handleDeleteBattle(battleId)} className="rounded-lg bg-rose-500 px-3 py-1.5 font-bold text-white">
                    Delete Selected Battle
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {battles.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090D14] px-3 py-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-100">{b.title}</p>
                    <p className="font-mono text-[11px] text-slate-400">{b.status} · {b.visibility || "PUBLIC"} · {b.leverage ?? b.max_leverage ?? 20}x</p>
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => setBattleId(b.id)} className="rounded border border-white/15 px-2 py-1">Select</button>
                    <button type="button" onClick={() => handleDeleteBattle(b.id)} className="rounded bg-rose-600/80 px-2 py-1 font-semibold text-white">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {selectedBattle && (
            <AdminBuilder
              battleId={selectedBattle.id}
              status={selectedBattle.status}
              joinedCount={joinedCount}
              seatCap={selectedBattle.seat_cap}
              symbols={selectedBattle.symbols ?? []}
              auditLogs={auditLogs}
              onAction={handleAdminAction}
            />
          )}
        </div>
      )}

      {view === "TRADER" && (
        <TraderCockpit
          fixedId={cleanId}
          nickname={nickname || cleanId}
          status="ACTIVE"
          stale={false}
          lastSyncedLabel="DB synced"
          balanceInr={balanceInr}
          equityInr={equityInr}
          usedMarginInr={usedMarginInr}
          rankBoard={rankBoard}
          onPlaceOrder={async (payload) => {
            const res = await fetch("/api/vip-battle/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ battleId, ...payload }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) setErrorMsg(data.error || "Order rejected.");
            else setStatusMsg(`Order accepted: ${payload.side} ${payload.lot} ${payload.symbol}`);
          }}
        />
      )}

      {view === "SPECTATOR" && (
        <SpectatorBoard
          title={selectedBattle?.title || "VIP Battle"}
          watchersCount={watchersCount}
          stale={false}
          lastSyncedLabel="DB synced"
          ended={selectedBattle?.status === "ENDED"}
          rows={spectatorRows}
        />
      )}

      <div className="h-80">
        <BattleChatDrawer messages={messages} onSend={handleSend} />
      </div>
    </main>
  );
}