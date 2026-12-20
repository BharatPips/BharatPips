"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LiveInrChartTerminal, type ClosedTradeRecord } from "@/components/LiveInrChartTerminal";
import { DEFAULT_USD_INR, formatInr, type OpenTrade } from "@/lib/tradingEngine";

export interface VipRulesConfig {
  dailyDrawdown?: { enabled: boolean; limitPct: number };
  maxDrawdown?: { enabled: boolean; limitPct: number };
  noHedging?: { enabled: boolean };
  maxLotSize?: { enabled: boolean; maxLot: number };
  maxOpenTrades?: { enabled: boolean; maxCount: number };
  requireSl?: { enabled: boolean };
}

export interface VipBattleRecord {
  id: string;
  title: string;
  starting_capital: number;
  leverage: number;
  duration_minutes: number;
  rules: VipRulesConfig;
  status: "LOBBY" | "LIVE" | "ENDED";
  visibility?: "APP" | "ADMIN" | "BOTH";
  starts_at: string | null;
  ends_at: string | null;
  settled_at: string | null;
}

export interface VipParticipantRecord {
  id: string;
  battle_id: string;
  user_id: string;
  display_name: string;
  role: "TRADER" | "SPECTATOR";
  status: "ACTIVE" | "BREACHED";
  breach_reason: string | null;
  balance: number;
  floating_pnl_inr: number;
  realized_pnl_inr: number;
  equity: number;
  pnl_pct: number;
  open_trades_count: number;
  win_count: number;
  loss_count: number;
  final_rank: number | null;
}

export interface VipTradeRecord {
  id: string;
  battle_id: string;
  participant_id: string;
  user_id: string;
  symbol: string;
  side: "BUY" | "SELL";
  status: "RUNNING" | "CLOSED";
  lot_size: number;
  entry_price: number;
  exit_price: number | null;
  floating_pnl_inr: number;
  realized_pnl_inr: number | null;
  close_reason: string | null;
  opened_at: string;
}

interface Props {
  userId: string;
  displayName: string;
  isAdmin?: boolean;
  usdInrRate?: number;
  onNotify?: (msg: string, type?: "ok" | "err") => void;
}

function vibrate(pattern: number | number[]) {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  try {
    if (typeof navigator.vibrate === "function") navigator.vibrate(pattern);
  } catch {}
}

function formatCountdown(endsAt: string | null, nowMs: number) {
  if (!endsAt) return "00:00:00";
  const diff = Math.max(0, Math.floor((new Date(endsAt).getTime() - nowMs) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatTraderCode(userId?: string, index = 0): string {
  const raw = String(userId || "").replace(/[^a-zA-Z0-9]/g, "");
  if (!raw) return `BP${String(index + 1).padStart(3, "0")}`;
  let sum = 0;
  for (let i = 0; i < raw.length; i++) sum = (sum * 31 + raw.charCodeAt(i)) % 999;
  return `BP${String((sum % 999) + 1).padStart(3, "0")}`;
}

function formatTraderLabel(participant: any, index = 0): string {
  const code = participant?.trader_code || participant?.code || formatTraderCode(participant?.user_id, index);
  const name = (participant?.display_name || participant?.full_name || participant?.name || "").trim();
  const cleanName = name && name.toLowerCase() !== "trader" ? name : "Trader";
  return `${code} · ${cleanName}`;
}
export function VipBattleArena({
  userId,
  displayName,
  isAdmin = false,
  usdInrRate = DEFAULT_USD_INR,
  onNotify,
}: Props) {
  const [battles, setBattles] = useState<VipBattleRecord[]>([]);
  const [memberships, setMemberships] = useState<VipParticipantRecord[]>([]);
  const [selectedBattleId, setSelectedBattleId] = useState<string>("");
  const [battle, setBattle] = useState<VipBattleRecord | null>(null);
  const [me, setMe] = useState<VipParticipantRecord | null>(null);
  const [participants, setParticipants] = useState<VipParticipantRecord[]>([]);
  const [trades, setTrades] = useState<VipTradeRecord[]>([]);
  const [selectedSpectatorTraderId, setSelectedSpectatorTraderId] = useState<string>("");

  // Passcode modal
  const [joinModal, setJoinModal] = useState<{ battleId: string; title: string; role: "TRADER" | "SPECTATOR" } | null>(null);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [joinShake, setJoinShake] = useState(false);

  // Admin VIP Builder
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingBattleId, setEditingBattleId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState("");
  const [traderPassInput, setTraderPassInput] = useState("");
  const [spectatorPassInput, setSpectatorPassInput] = useState("");
  const [capitalInput, setCapitalInput] = useState("10000");
  const [leverageInput, setLeverageInput] = useState("10");
  const [durationInput, setDurationInput] = useState("30");
  const [visibilityInput, setVisibilityInput] = useState<"APP" | "ADMIN" | "BOTH">("BOTH");
  const [isSaving, setIsSaving] = useState(false);
  const [rules, setRules] = useState<VipRulesConfig>({
    dailyDrawdown: { enabled: true, limitPct: 5 },
    maxDrawdown: { enabled: true, limitPct: 10 },
    noHedging: { enabled: true },
    maxLotSize: { enabled: false, maxLot: 1 },
    maxOpenTrades: { enabled: false, maxCount: 5 },
    requireSl: { enabled: false },
  });

  // Live trading state for VIP Trader
  const [openTrades, setOpenTrades] = useState<OpenTrade[]>([]);
  const [closedTrades, setClosedTrades] = useState<ClosedTradeRecord[]>([]);
  const [breachShake, setBreachShake] = useState(false);
  const [rankDeltaMap, setRankDeltaMap] = useState<Record<string, "UP" | "DOWN" | "SAME">>({});
  const prevRanksRef = useRef<Record<string, number>>({});
  const prevEndedRef = useRef<boolean>(false);
  const lastTickSecRef = useRef<number>(-1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const loadLobby = useCallback(async () => {
    try {
      const res = await fetch(`/api/vip-battles?userId=${encodeURIComponent(userId)}&isAdmin=${isAdmin ? "1" : "0"}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!data?.ok) return;
      const list: VipBattleRecord[] = Array.isArray(data.battles) ? data.battles : [];
      const mems: VipParticipantRecord[] = Array.isArray(data.memberships) ? data.memberships : [];
      setBattles(list);
      setMemberships(mems);
      if (!selectedBattleId && list.length > 0) {
        const preferred = mems[0]?.battle_id || list[0].id;
        setSelectedBattleId(preferred);
      }
    } catch {}
  }, [userId, selectedBattleId]);

  const loadBattleDetail = useCallback(
    async (id: string) => {
      if (!id) return;
      try {
        const res = await fetch(
          `/api/vip-battles?battleId=${encodeURIComponent(id)}&userId=${encodeURIComponent(userId)}`,
          { cache: "no-store" }
        );
        const data = await res.json().catch(() => null);
        if (!data?.ok) return;
        setBattle(data.battle);
        setMe(data.me || null);

        const parts: VipParticipantRecord[] = Array.isArray(data.participants) ? data.participants : [];
        const tradersOnly = parts
          .filter((p) => p.role === "TRADER")
          .sort((a, b) => {
            if (a.final_rank && b.final_rank) return a.final_rank - b.final_rank;
            if (a.status !== b.status) return a.status === "ACTIVE" ? -1 : 1;
            return Number(b.equity || 0) - Number(a.equity || 0);
          });

        const nextDeltas: Record<string, "UP" | "DOWN" | "SAME"> = {};
        tradersOnly.forEach((p, idx) => {
          const rank = idx + 1;
          const prev = prevRanksRef.current[p.user_id];
          if (prev !== undefined && prev !== rank) {
            nextDeltas[p.user_id] = rank < prev ? "UP" : "DOWN";
            if (p.user_id === userId && rank < prev) vibrate([15, 25, 35]);
          } else {
            nextDeltas[p.user_id] = "SAME";
          }
          prevRanksRef.current[p.user_id] = rank;
        });
        setRankDeltaMap(nextDeltas);
        setParticipants(parts);

        const tList: VipTradeRecord[] = Array.isArray(data.trades) ? data.trades : [];
        setTrades(tList);

        if (!selectedSpectatorTraderId && tradersOnly[0]) {
          setSelectedSpectatorTraderId(tradersOnly[0].user_id);
        }

        if (data.battle?.status === "ENDED" && !prevEndedRef.current) {
          prevEndedRef.current = true;
          vibrate([30, 40, 30, 40, 80]);
        }
      } catch {}
    },
    [userId, selectedSpectatorTraderId]
  );

  useEffect(() => {
    void loadLobby();
  }, [loadLobby]);

  useEffect(() => {
    if (!selectedBattleId) return;
    prevEndedRef.current = false;
    void loadBattleDetail(selectedBattleId);
    const iv = window.setInterval(() => {
      void loadBattleDetail(selectedBattleId);
    }, 1800);
  


  return () => window.clearInterval(iv);
  }, [selectedBattleId, loadBattleDetail]);

  // Live countdown + final 10s haptic tick
  useEffect(() => {
    const iv = window.setInterval(() => {
      const cur = Date.now();
      setNowMs(cur);
      if (battle?.status === "LIVE" && battle.ends_at) {
        const remSec = Math.max(0, Math.floor((new Date(battle.ends_at).getTime() - cur) / 1000));
        if (remSec > 0 && remSec <= 10 && remSec !== lastTickSecRef.current) {
          lastTickSecRef.current = remSec;
          vibrate(12);
        }
        if (remSec === 0 && selectedBattleId) {
          void loadBattleDetail(selectedBattleId);
        }
      }
    }, 500);
    return () => window.clearInterval(iv);
  }, [battle?.status, battle?.ends_at, selectedBattleId, loadBattleDetail]);

  const handleJoinSubmit = async () => {
    if (!joinModal) return;
    vibrate(18);
    const res = await fetch("/api/vip-battles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "JOIN",
        battleId: joinModal.battleId,
        userId,
        displayName,
        role: joinModal.role,
        passcode: passcodeInput.trim(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!data?.ok) {
      vibrate([60, 30, 60]);
      setJoinShake(true);
      window.setTimeout(() => setJoinShake(false), 380);
      onNotify?.(data?.error || "Invalid passcode", "err");
      return;
    }
    vibrate([25, 40, 25]);
    setJoinModal(null);
    setPasscodeInput("");
    setSelectedBattleId(joinModal.battleId);
    onNotify?.(`Joined ${joinModal.title} as ${joinModal.role}`, "ok");
    await loadLobby();
    await loadBattleDetail(joinModal.battleId);
  };

  const handleSaveBattle = async () => {
    if (isSaving) return;
    setIsSaving(true);
    vibrate(20);
    const payload = editingBattleId
      ? {
          action: "UPDATE_RULES",
          battleId: editingBattleId,
          title: titleInput,
          traderPass: traderPassInput || undefined,
          spectatorPass: spectatorPassInput || undefined,
          startingCapital: Number(capitalInput) || 10000,
          leverage: Number(leverageInput) || 10,
          durationMinutes: Number(durationInput) || 30,
          visibility: visibilityInput,
          rules,
        }
      : {
          action: "CREATE",
          adminId: userId,
          title: titleInput,
          traderPass: traderPassInput,
          spectatorPass: spectatorPassInput,
          startingCapital: Number(capitalInput) || 10000,
          leverage: Number(leverageInput) || 10,
          durationMinutes: Number(durationInput) || 30,
          visibility: visibilityInput,
          rules,
        };

    const res = await fetch("/api/vip-battles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!data?.ok) {
      setIsSaving(false);
      vibrate([60, 30, 60]);
      onNotify?.(data?.error || "Could not save VIP battle", "err");
      return;
    }
    vibrate([25, 40, 25]);
    setShowBuilder(false);
    setEditingBattleId(null);
    setIsSaving(false);
    onNotify?.(editingBattleId ? "VIP rules updated" : "VIP Battle created", "ok");
    await loadLobby();
    if (data?.battle?.id) {
      setSelectedBattleId(data.battle.id);
      await loadBattleDetail(data.battle.id);
    }
  };

  
  const handleAdminManage = async (
    action: "CLOSE" | "DELETE" | "SET_VISIBILITY",
    battleId: string,
    visibility?: "APP" | "ADMIN" | "BOTH"
  ) => {
    if (action === "DELETE" && typeof window !== "undefined") {
      const ok = window.confirm("Is VIP Battle ko permanently remove karna hai?");
      if (!ok) return;
    }
    vibrate(action === "DELETE" ? [80, 40, 80] : 20);
    const res = await fetch("/api/vip-battles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, battleId, visibility }),
    });
    const data = await res.json().catch(() => ({}));
    if (!data?.ok) {
      onNotify?.(data?.error || "Action failed", "err");
      return;
    }
    if (action === "DELETE") {
      setSelectedBattleId("");
      setBattle(null);
      onNotify?.("VIP Battle removed", "ok");
    } else if (action === "CLOSE") {
      onNotify?.("VIP Battle closed & hidden from app", "ok");
    } else {
      onNotify?.(`Visibility set to ${visibility}`, "ok");
    }
    await loadLobby();
    if (action !== "DELETE") await loadBattleDetail(battleId);
  };

  const handleAdminAction = async (action: "START" | "END", battleId: string) => {
    vibrate(action === "START" ? [25, 40, 25] : [80, 40, 80]);
    const res = await fetch("/api/vip-battles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, battleId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!data?.ok) {
      onNotify?.(data?.error || "Action failed", "err");
      return;
    }
    onNotify?.(action === "START" ? "VIP Battle is now LIVE" : "VIP Battle settled & locked", "ok");
    await loadLobby();
    await loadBattleDetail(battleId);
  };

  // Sync live trader equity + active rules to server
  const syncTraderState = useCallback(
    async (nextOpen: OpenTrade[], nextClosed: ClosedTradeRecord[]) => {
      if (!battle || battle.status !== "LIVE" || !me || me.role !== "TRADER" || me.status === "BREACHED") return;
      const realizedInr = nextClosed.reduce((acc, t) => acc + Number(t.realizedPnlInr || 0), 0);
      const balance = Number(battle.starting_capital) + realizedInr;
      const res = await fetch("/api/vip-battles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SYNC",
          battleId: battle.id,
          userId,
          balance,
          floatingPnlInr: 0,
          realizedPnlInr: realizedInr,
          openTrades: nextOpen.map((t: any) => ({
            ...t,
            openedAt: t?.openedAt || t?.opened_at || new Date().toISOString(),
          })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (data?.breached) {
        vibrate([100, 50, 100, 50, 150]);
        setBreachShake(true);
        window.setTimeout(() => setBreachShake(false), 500);
        setOpenTrades([]);
        onNotify?.(`BREACHED: ${data.breachReason}`, "err");
        await loadBattleDetail(battle.id);
      }
    },
    [battle, me, userId, onNotify, loadBattleDetail]
  );

  const rankedTraders = useMemo(() => {
    return participants
      .filter((p) => p.role === "TRADER")
      .sort((a, b) => {
        if (a.final_rank && b.final_rank) return a.final_rank - b.final_rank;
        if (a.status !== b.status) return a.status === "ACTIVE" ? -1 : 1;
        return Number(b.equity || 0) - Number(a.equity || 0);
      });
  }, [participants]);
  const focusedTrader = useMemo(
    () => (rankedTraders || []).find((t: any) => t.user_id === selectedSpectatorTraderId) || (rankedTraders || [])[0] || null,
    [rankedTraders, selectedSpectatorTraderId]
  );



  const countdownStr = formatCountdown(battle?.ends_at || null, nowMs);
  const remSec = battle?.ends_at ? Math.max(0, Math.floor((new Date(battle.ends_at).getTime() - nowMs) / 1000)) : 9999;
  const isBreachedTrader = me?.role === "TRADER" && me?.status === "BREACHED";
  const isSpectator = me?.role === "SPECTATOR";
  const isEnded = battle?.status === "ENDED";

  // BP_LIVE_TELEMETRY_POLL
  useEffect(() => {
    if (!selectedBattleId || battle?.status !== "LIVE") return;
    const iv = window.setInterval(() => {
      if (typeof loadBattleDetail === "function") {
        void loadBattleDetail(selectedBattleId);
      }
    }, 1200);
    return () => window.clearInterval(iv);
  }, [selectedBattleId, battle?.status, loadBattleDetail]);

  const spectatorFocusTrades = useMemo(
    () => trades.filter((t) => t.user_id === selectedSpectatorTraderId),
    [trades, selectedSpectatorTraderId]
  );

  // BP_CLEAN_TELEMETRY_FALLBACK
  const focusedStats = useMemo(() => {
    const rawTrades: any[] = Array.isArray(spectatorFocusTrades) ? spectatorFocusTrades : [];
    const fallbackOpenCount = Number((focusedTrader as any)?.open_trades_count ?? (focusedTrader as any)?.openCount ?? 0);
    const fallbackWins = Number((focusedTrader as any)?.wins ?? 0);
    const fallbackLosses = Number((focusedTrader as any)?.losses ?? 0);
    const list = rawTrades;
    const openList = list.filter((t: any) => t?.status === "RUNNING");
    const closedList = list.filter((t: any) => t?.status === "CLOSED");
    const pnls = closedList.map((t: any) => Number(t?.realized_pnl_inr ?? 0));
    const wins = pnls.filter((v: number) => v > 0).length;
    const losses = pnls.filter((v: number) => v < 0).length;
    const bestTrade = pnls.length ? Math.max(...pnls) : 0;
    const worstTrade = pnls.length ? Math.min(...pnls) : 0;
    const avgCloseSec = closedList.length
      ? Math.round(
          closedList.reduce((acc: number, t: any) => {
            const a = t?.opened_at ? new Date(t.opened_at).getTime() : 0;
            const b = t?.closed_at ? new Date(t.closed_at).getTime() : Date.now();
            return acc + (a && b && b >= a ? (b - a) / 1000 : 0);
          }, 0) / closedList.length
        )
      : 0;
    const openCount = openList.length || (closedList.length === 0 ? fallbackOpenCount : 0);
    const winsFinal = wins || (closedList.length === 0 ? fallbackWins : 0);
    const lossesFinal = losses || (closedList.length === 0 ? fallbackLosses : 0);
    const total = Math.max(list.length, openCount + winsFinal + lossesFinal);
    return { total, openCount, closedCount: closedList.length, wins: winsFinal, losses: lossesFinal, bestTrade, worstTrade, avgCloseSec };
  }, [spectatorFocusTrades]);

  return (
    <div
      className={`space-y-4 rounded-3xl border border-amber-400/30 bg-[#07090f] p-4 sm:p-6 text-slate-100 shadow-[0_0_60px_rgba(245,158,11,0.08)] transition-transform ${
        breachShake ? "animate-bounce" : ""
      }`}
    >
      {/* VIP Arena Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/20 pb-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-0.5 text-[11px] font-mono uppercase tracking-widest text-amber-300">
            VIP Battle Arena
          </div>
          <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {battle ? battle.title : "Live Stage VIP Battles"}
          </h2>
          <p className="text-xs text-slate-400">
            Permanent membership • Separate Trader &amp; Spectator passes • Live equity rank • Auto-breach &amp; auto-settle
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {battle?.status === "LIVE" && (
            <div
              className={`rounded-2xl border px-4 py-2 font-mono text-lg sm:text-xl font-black tracking-wider ${
                remSec <= 60
                  ? "border-rose-500/60 bg-rose-950/50 text-rose-300 animate-pulse"
                  : remSec <= 300
                  ? "border-amber-400/60 bg-amber-950/40 text-amber-300"
                  : "border-emerald-400/50 bg-emerald-950/30 text-emerald-300"
              }`}
            >
              {countdownStr}
            </div>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                vibrate(18);
                setEditingBattleId(null);
                setTitleInput("");
                setTraderPassInput("");
                setSpectatorPassInput("");
                setShowBuilder((v) => !v);
              }}
              className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2 text-xs font-mono font-bold text-slate-950 active:scale-[0.97] transition"
            >
              {showBuilder ? "Close Builder" : "+ Create VIP Battle"}
            </button>
          )}
        </div>
      </div>

      {/* Permanent "My VIP Battles" Strip + All Battles */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 flex flex-wrap gap-2">
          {battles.map((b) => {
            const joined = memberships.find((m) => m.battle_id === b.id);
            const active = b.id === selectedBattleId;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  vibrate(14);
                  setSelectedBattleId(b.id);
                }}
                className={`rounded-2xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                  active
                    ? "border-amber-400 bg-amber-500/15 shadow-[0_0_24px_rgba(245,158,11,0.18)]"
                    : "border-slate-800 bg-[#0d121d] hover:border-amber-400/40"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-white">
                  <span>{b.title}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                      b.status === "LIVE"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : b.status === "ENDED"
                        ? "bg-slate-700 text-slate-200"
                        : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {b.status}
                  </span>
                  {isAdmin && b.visibility === "ADMIN" && (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-300">ADMIN ONLY</span>
                  )}
                </div>
                <div className="mt-1 text-[11px] font-mono text-amber-200/80">
                  {joined ? `Saved: ${joined.role}${joined.status === "BREACHED" ? " • BREACHED" : ""}` : "Passcode required"}
                </div>
              </button>
            );
          })}
        </div>

        {/* Join / Switch Buttons for Selected Battle */}
        {battle && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {(!me || me.role !== "TRADER") && !isEnded && (
              <button
                type="button"
                onClick={() => {
                  vibrate(18);
                  setPasscodeInput("");
                  setJoinModal({ battleId: battle.id, title: battle.title, role: "TRADER" });
                }}
                className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-mono font-bold text-amber-200 hover:bg-amber-500/25 active:scale-[0.97] transition"
              >
                Join as Trader (Pass)
              </button>
            )}
            {(!me || me.role !== "SPECTATOR") && (
              <button
                type="button"
                onClick={() => {
                  vibrate(18);
                  setPasscodeInput("");
                  setJoinModal({ battleId: battle.id, title: battle.title, role: "SPECTATOR" });
                }}
                className="rounded-xl border border-sky-400/40 bg-sky-500/10 px-3.5 py-2 text-xs font-mono font-bold text-sky-200 hover:bg-sky-500/20 active:scale-[0.97] transition"
              >
                {isBreachedTrader ? "Switch to Spectator" : "Spectator Pass"}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Admin VIP Builder / Pre-Start Rules Editor */}
      {isAdmin && showBuilder && (
        <div className="rounded-2xl border border-amber-400/40 bg-[#0d121d] p-4 space-y-3">
          <div className="text-sm font-bold text-amber-300 font-mono">
            {editingBattleId ? "Edit VIP Battle Rules (Pre-Start Only)" : "Create VIP Battle & Custom Rules"}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
            <input value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="Battle Title" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <input value={traderPassInput} onChange={(e) => setTraderPassInput(e.target.value)} placeholder="Trader Passcode" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <input value={spectatorPassInput} onChange={(e) => setSpectatorPassInput(e.target.value)} placeholder="Spectator Passcode" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <input type="number" value={capitalInput} onChange={(e) => setCapitalInput(e.target.value)} placeholder="Capital (INR)" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <input type="number" value={leverageInput} onChange={(e) => setLeverageInput(e.target.value)} placeholder="Leverage" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <input type="number" value={durationInput} onChange={(e) => setDurationInput(e.target.value)} placeholder="Duration (mins)" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <select value={visibilityInput} onChange={(e) => setVisibilityInput(e.target.value as "APP" | "ADMIN" | "BOTH")} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-amber-300">
              <option value="BOTH">Show: App + Admin (Both)</option>
              <option value="APP">Show: App Only</option>
              <option value="ADMIN">Show: Admin Only (Hidden on App)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs font-mono">
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(rules.dailyDrawdown?.enabled)} onChange={(e) => setRules((r) => ({ ...r, dailyDrawdown: { enabled: e.target.checked, limitPct: r.dailyDrawdown?.limitPct ?? 5 } }))} />
                Daily DD %
              </span>
              <input type="number" className="w-16 rounded bg-slate-900 px-2 py-1 text-amber-300" value={rules.dailyDrawdown?.limitPct ?? 5} onChange={(e) => setRules((r) => ({ ...r, dailyDrawdown: { enabled: r.dailyDrawdown?.enabled ?? true, limitPct: Number(e.target.value) || 5 } }))} />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(rules.maxDrawdown?.enabled)} onChange={(e) => setRules((r) => ({ ...r, maxDrawdown: { enabled: e.target.checked, limitPct: r.maxDrawdown?.limitPct ?? 10 } }))} />
                Max DD %
              </span>
              <input type="number" className="w-16 rounded bg-slate-900 px-2 py-1 text-amber-300" value={rules.maxDrawdown?.limitPct ?? 10} onChange={(e) => setRules((r) => ({ ...r, maxDrawdown: { enabled: r.maxDrawdown?.enabled ?? true, limitPct: Number(e.target.value) || 10 } }))} />
            </label>

            <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
              <input type="checkbox" checked={Boolean(rules.noHedging?.enabled)} onChange={(e) => setRules((r) => ({ ...r, noHedging: { enabled: e.target.checked } }))} />
              No Hedging
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(rules.maxLotSize?.enabled)} onChange={(e) => setRules((r) => ({ ...r, maxLotSize: { enabled: e.target.checked, maxLot: r.maxLotSize?.maxLot ?? 1 } }))} />
                Max Lot
              </span>
              <input type="number" step="0.1" className="w-16 rounded bg-slate-900 px-2 py-1 text-amber-300" value={rules.maxLotSize?.maxLot ?? 1} onChange={(e) => setRules((r) => ({ ...r, maxLotSize: { enabled: r.maxLotSize?.enabled ?? true, maxLot: Number(e.target.value) || 1 } }))} />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(rules.maxOpenTrades?.enabled)} onChange={(e) => setRules((r) => ({ ...r, maxOpenTrades: { enabled: e.target.checked, maxCount: r.maxOpenTrades?.maxCount ?? 5 } }))} />
                Max Trades
              </span>
              <input type="number" className="w-16 rounded bg-slate-900 px-2 py-1 text-amber-300" value={rules.maxOpenTrades?.maxCount ?? 5} onChange={(e) => setRules((r) => ({ ...r, maxOpenTrades: { enabled: r.maxOpenTrades?.enabled ?? true, maxCount: Number(e.target.value) || 5 } }))} />
            </label>

            <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
              <input type="checkbox" checked={Boolean(rules.requireSl?.enabled)} onChange={(e) => setRules((r) => ({ ...r, requireSl: { enabled: e.target.checked } }))} />
              Require SL
            </label>
          </div>

          <button
            type="button"
            onClick={handleSaveBattle}
            disabled={isSaving}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-mono font-bold text-slate-950 active:scale-[0.97] disabled:opacity-50"
          >
            {isSaving ? "Saving..." : editingBattleId ? "Save Rules" : "Launch VIP Battle"}
          </button>
        </div>
      )}

      {/* Admin Controls for Selected Battle */}
      {isAdmin && battle && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-[#0d121d] px-4 py-2.5 text-xs font-mono">
          <span className="text-amber-300 font-bold">Host Controls:</span>
          {battle.status === "LOBBY" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingBattleId(battle.id);
                  setTitleInput(battle.title);
                  setCapitalInput(String(battle.starting_capital));
                  setLeverageInput(String(battle.leverage));
                  setDurationInput(String(battle.duration_minutes));
                  setRules(battle.rules || {});
                  setShowBuilder(true);
                }}
                className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-amber-200 active:scale-[0.97]"
              >
                Edit Rules
              </button>
              <button
                type="button"
                onClick={() => handleAdminAction("START", battle.id)}
                className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-slate-950 active:scale-[0.97]"
              >
                Start Battle
              </button>
            </>
          )}

          <select
            value={battle.visibility || "BOTH"}
            onChange={(e) => handleAdminManage("SET_VISIBILITY", battle.id, e.target.value as "APP" | "ADMIN" | "BOTH")}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-amber-200"
          >
            <option value="BOTH">Both (App + Admin)</option>
            <option value="APP">App</option>
            <option value="ADMIN">Admin Only</option>
          </select>
          <button
            type="button"
            onClick={() => handleAdminManage("CLOSE", battle.id)}
            className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-bold text-amber-200 active:scale-[0.97]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => handleAdminManage("DELETE", battle.id)}
            className="rounded-lg border border-rose-500/50 bg-rose-600/20 px-3 py-1 font-bold text-rose-300 active:scale-[0.97]"
          >
            Remove
          </button>
          {battle.status === "LIVE" && (
            <button
              type="button"
              onClick={() => handleAdminAction("END", battle.id)}
              className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white active:scale-[0.97]"
            >
              End &amp; Settle Now
            </button>
          )}
        </div>
      )}

      {/* ENDED VIEW: Only Winner Podium (1st, 2nd, 3rd...) + Frozen Ranks, NO Trading */}
      {battle && isEnded && (
        <div className="space-y-4 rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-500/10 to-[#0c101a] p-5">
          <div className="text-center">
            <div className="text-xs font-mono uppercase tracking-widest text-amber-300">Battle Settled • Trading Locked</div>
            <h3 className="mt-1 text-2xl font-black text-white">Final VIP Winner Podium</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {rankedTraders.slice(0, 3).map((p, i) => (
              <div
                key={p.id}
                className={`rounded-2xl border p-4 text-center font-mono ${
                  i === 0
                    ? "border-amber-400 bg-amber-500/15 shadow-[0_0_30px_rgba(245,158,11,0.2)]"
                    : i === 1
                    ? "border-slate-300/50 bg-slate-800/40"
                    : "border-orange-400/50 bg-orange-950/30"
                }`}
              >
                <div className="text-2xl font-black text-amber-300">#{i + 1}</div>
                <div className="mt-1 text-base font-bold text-white">{p.display_name}</div>
                <div className="mt-1 text-sm text-emerald-300">{formatInr(p.equity)}</div>
                <div className="text-xs text-slate-300">{p.pnl_pct >= 0 ? `+${p.pnl_pct}%` : `${p.pnl_pct}%`}</div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            {rankedTraders.map((p, i) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-2.5 text-xs font-mono"
              >
                <div className="flex items-center gap-3">
                  <span className="font-black text-amber-300">#{p.final_rank || i + 1}</span>
                  <span className="font-bold text-white">{p.display_name}</span>
                  {p.status === "BREACHED" && (
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-300">BREACHED</span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-slate-300">{formatInr(p.equity)}</span>
                  <span className={p.pnl_pct >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                    {p.pnl_pct >= 0 ? `+${p.pnl_pct}%` : `${p.pnl_pct}%`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LIVE / LOBBY ARENA */}
      {battle && !isEnded && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left / Main: Trader Terminal OR Spectator Live Board */}
          <div className="xl:col-span-8 space-y-3">
            {isBreachedTrader && (
              <div className="rounded-2xl border border-rose-500/50 bg-rose-950/60 p-4 font-mono space-y-2">
                <div className="text-sm font-black text-rose-300">ACCOUNT BREACHED — AUTO-EXITED FROM VIP TRADING</div>
                <div className="text-xs text-rose-100">{me?.breach_reason || "Rule violation detected. Open trades auto-closed."}</div>
                <button
                  type="button"
                  onClick={() => {
                    vibrate(18);
                    setPasscodeInput("");
                    setJoinModal({ battleId: battle.id, title: battle.title, role: "SPECTATOR" });
                  }}
                  className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 active:scale-[0.97]"
                >
                  Enter Spectator Pass to Watch Live Board
                </button>
              </div>
            )}

            {me?.role === "TRADER" && !isBreachedTrader ? (
              <LiveInrChartTerminal
                accountKey={`vip_${battle.id}_${userId}`}
                accountEnded={battle.status !== "LIVE"}
                accountLabel={`${battle.title} • ${displayName}`}
                competitionLabel="VIP Battle"
                balance={Number(battle.starting_capital || 10000)}
                leverage={Number(battle.leverage || 10)}
                usdInrRate={usdInrRate}
                onTradesChange={(nextOpen, nextClosed) => {
                  setOpenTrades(nextOpen);
                  setClosedTrades(nextClosed);
                  void syncTraderState(nextOpen, nextClosed);
                }}
                onNotify={onNotify}
              />
            ) : (
              /* VIP Live Board (Spectator / Lobby Preview) */
              <div className="rounded-2xl border border-amber-400/25 bg-[#0d121d] p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-mono uppercase tracking-wider text-amber-300">
                      {isSpectator ? "Spectator Mode • Trading Disabled" : "VIP Live Board Preview"}
                    </div>
                    <h3 className="text-base font-bold text-white">Live Trader Telemetry &amp; Drill-Down</h3>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-mono text-emerald-300">
                    {rankedTraders.filter((t) => t.status === "ACTIVE").length} Active Traders
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {rankedTraders.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        vibrate(12);
                        setSelectedSpectatorTraderId(t.user_id);
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-mono transition ${
                        selectedSpectatorTraderId === t.user_id
                          ? "border-amber-400 bg-amber-500/15 text-amber-200"
                          : "border-slate-800 bg-slate-950 text-slate-300"
                      }`}
                    >
                      {t.display_name} • {formatInr(t.equity)}
                    </button>
                  ))}
                </div>

                
                {focusedTrader && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                      <div className="text-[10px] text-slate-400">Total / Open / Closed</div>
                      <div className="font-bold text-white">{focusedStats.total} / <span className="text-amber-300">{focusedStats.openCount}</span> / <span className="text-sky-300">{focusedStats.closedCount}</span></div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                      <div className="text-[10px] text-slate-400">Profit / Loss Trades</div>
                      <div className="font-bold"><span className="text-emerald-400">{focusedStats.wins}W</span> · <span className="text-rose-400">{focusedStats.losses}L</span></div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                      <div className="text-[10px] text-slate-400">Best / Worst Trade</div>
                      <div className="font-bold"><span className="text-emerald-400">{formatInr(focusedStats.bestTrade)}</span> / <span className="text-rose-400">{formatInr(focusedStats.worstTrade)}</span></div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                      <div className="text-[10px] text-slate-400">Avg Closing Time</div>
                      <div className="font-bold text-amber-300">{focusedStats.avgCloseSec}s</div>
                    </div>
                  </div>
                )}

<div className="space-y-2">
                  {spectatorFocusTrades.length === 0 ? (
                    <p className="text-xs font-mono text-slate-400">No trade telemetry for selected trader yet.</p>
                  ) : (
                    spectatorFocusTrades.map((tr) => (
                      <div
                        key={tr.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono"
                      >
                        <div>
                          <span className={tr.side === "BUY" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                            {tr.side}
                          </span>{" "}
                          {tr.lot_size} {tr.symbol} @ {Number(tr.entry_price).toFixed(2)} •{" "}
                          <span className="text-slate-400">{tr.status}</span>
                        </div>
                        <div className={Number(tr.realized_pnl_inr ?? tr.floating_pnl_inr) >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                          {formatInr(Number(tr.realized_pnl_inr ?? tr.floating_pnl_inr))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Dedicated VIP Rank Board (Only VIP Traders, Live Equity) */}
          <div className="xl:col-span-4 space-y-3">
            <div className="rounded-2xl border border-amber-400/30 bg-[#0d121d] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-wider text-amber-300 font-mono">
                  VIP Rank Board
                </h3>
                <span className="text-[11px] font-mono text-slate-400">Live Equity</span>
              </div>

              <div className="space-y-2">
                {rankedTraders.length === 0 ? (
                  <p className="text-xs font-mono text-slate-400">Waiting for VIP traders to join...</p>
                ) : (
                  rankedTraders.map((p, idx) => {
                    const delta = rankDeltaMap[p.user_id];
                    return (
                      <div
                        key={p.id}
                        onClick={() => { vibrate(12); setSelectedSpectatorTraderId(p.user_id); // BP_RANK_CLICK_SYNC
    if (selectedBattleId && typeof loadBattleDetail === "function") { void loadBattleDetail(selectedBattleId); } }}
                        role="button"
                        tabIndex={0}
                        className={`cursor-pointer flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-mono transition-all duration-300 ${
                          p.status === "BREACHED"
                            ? "border-rose-500/40 bg-rose-950/30 opacity-75"
                            : p.user_id === userId
                            ? "border-amber-400/60 bg-amber-500/10"
                            : "border-slate-800 bg-slate-950/80"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-amber-300">#{idx + 1}</span>
                            {delta === "UP" && <span className="text-emerald-400">▲</span>}
                            {delta === "DOWN" && <span className="text-rose-400">▼</span>}
                            <span className="font-bold text-white truncate">{p.display_name}</span>
                            {p.status === "BREACHED" && (
                              <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] text-rose-300">
                                BREACHED
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            W:{p.win_count} / L:{p.loss_count} • Open:{p.open_trades_count}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="font-bold text-white">{formatInr(p.equity)}</div>
                          <div className={p.pnl_pct >= 0 ? "text-emerald-400" : "text-rose-400"}>
                            {p.pnl_pct >= 0 ? `+${p.pnl_pct}%` : `${p.pnl_pct}%`}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Passcode Modal */}
      {joinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-sm rounded-2xl border border-amber-400/50 bg-[#0b101b] p-5 space-y-4 ${
              joinShake ? "animate-bounce" : ""
            }`}
          >
            <div>
              <div className="text-[11px] font-mono uppercase text-amber-300">VIP Passcode Gate</div>
              <h4 className="text-lg font-bold text-white">{joinModal.title}</h4>
              <p className="text-xs text-slate-400">Enter {joinModal.role} passcode to join.</p>
            </div>
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Enter passcode"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setJoinModal(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-mono text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleJoinSubmit}
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-mono font-bold text-slate-950 active:scale-[0.97]"
              >
                Unlock {joinModal.role}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

