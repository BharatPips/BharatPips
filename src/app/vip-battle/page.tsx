"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import {
  VIP_RULE_METAS,
  countActiveVipRules,
  createDefaultVipRules,
  type VipRuleKey,
  type VipRuleMeta,
  type VipRulesMap,
} from "@/lib/vip-battle/rules";

type LifecycleStatus = "LOBBY" | "LIVE" | "PAUSED" | "LOCKING" | "ENDED";
type VisibilityMode = "ADMIN" | "APP" | "BOTH";

type VipBattleRow = {
  id: string;
  title: string;
  tier?: "BEGINNER" | "PRO" | "ELITE";
  mode?: "SIMPLE" | "PRO_DD";
  visibility?: VisibilityMode;
  status?: LifecycleStatus;
  starting_capital_inr?: number;
  leverage?: number;
  duration_seconds?: number;
  remaining_seconds?: number;
  paused_remaining_sec?: number | null;
  trader_seat_cap?: number;
  spectator_seat_cap?: number;
  require_approval?: boolean;
  allowed_symbols?: string[];
  rules_json?: Partial<VipRulesMap>;
  ended_at?: string | null;
  settled_at?: string | null;
  archived_at?: string | null;
  created_at: string;
  created_by: string;
};

type JoinRequestRow = {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "TRADER" | "SPECTATOR";
  status: "PENDING" | "APPROVED" | "REJECTED";
  created_at: string;
};

const LEVERAGE_PRESETS = [1, 10, 50, 100, 200, 500, 1000, 2000];
const SYMBOL_OPTIONS = ["XAUUSD", "BTCUSDT", "ETHUSDT", "EURUSD", "GBPUSD", "US30"];

export default function VipBattlePage(props: {
  currentUserId?: string;
  currentUserEmail?: string;
}) {
  
    const [resolvedUser, setResolvedUser] = useState<{ id: string; email: string }>({
    id: props.currentUserId ?? "",
    email: props.currentUserEmail ?? "",
  });

  useEffect(() => {
    if (props.currentUserId || props.currentUserEmail) {
      setResolvedUser({
        id: props.currentUserId ?? "",
        email: props.currentUserEmail ?? "",
      });
      return;
    }
    try {
      const rawSession =
        window.localStorage.getItem("bp_session_user") ||
        window.localStorage.getItem("bharatpips_user") ||
        "";
      if (rawSession) {
        const parsed = JSON.parse(rawSession) as { id?: string; userId?: string; email?: string };
        setResolvedUser({
          id: String(parsed.id ?? parsed.userId ?? ""),
          email: String(parsed.email ?? ""),
        });
      }
    } catch {}
  }, [resolvedUser.id, resolvedUser.email]
  );

    const [serverIsAdmin, setServerIsAdmin] = useState(false);
  const clientIsAdmin = useMemo(
    () => isVipOwnerAdmin(resolvedUser.id, resolvedUser.email),
    [resolvedUser.id, resolvedUser.email]
  );
  const isAdmin = Boolean(serverIsAdmin && clientIsAdmin && isVipOwnerAdmin(resolvedUser.id, resolvedUser.email));
  const actorId = (resolvedUser.id || resolvedUser.email || "GUEST").trim();

  const [userTab, setUserTab] = useState<"LIVE" | "ENDED">("LIVE");
  const [showCreate, setShowCreate] = useState(false);
  const [battles, setBattles] = useState<VipBattleRow[]>([]);
  const [requests, setRequests] = useState<JoinRequestRow[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Builder form state
  const [title, setTitle] = useState("");
  const [tier, setTier] = useState<"BEGINNER" | "PRO" | "ELITE">("PRO");
  const [mode, setMode] = useState<"SIMPLE" | "PRO_DD">("PRO_DD");
  const [visibility, setVisibility] = useState<VisibilityMode>("BOTH");
  const [capitalInr, setCapitalInr] = useState(100000);
  const [leverage, setLeverage] = useState(100);
  const [durationHours, setDurationHours] = useState(2);
  const [traderCap, setTraderCap] = useState(25);
  const [spectatorCap, setSpectatorCap] = useState(200);
  const [requireApproval, setRequireApproval] = useState(true);
  const [traderPass, setTraderPass] = useState("");
  const [spectatorPass, setSpectatorPass] = useState("");
  const [symbols, setSymbols] = useState<string[]>(["XAUUSD", "BTCUSDT", "ETHUSDT", "EURUSD"]);
  const [rules, setRules] = useState<VipRulesMap>(() => createDefaultVipRules());
  const [ruleTab, setRuleTab] = useState<"ALL" | VipRuleMeta["category"]>("ALL");

  // Passcode modal state
  const [joinBattleId, setJoinBattleId] = useState<string | null>(null);
  const [joinRole, setJoinRole] = useState<"TRADER" | "SPECTATOR">("TRADER");
  const [joinPass, setJoinPass] = useState("");
    const [selectedBattle, setSelectedBattle] = useState<VipBattleRow | null>(null);
  const [inspectBattleId, setInspectBattleId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    visibility: VisibilityMode;
    starting_capital_inr: number;
    leverage: number;
    trader_seat_cap: number;
    spectator_seat_cap: number;
    require_approval: boolean;
  } | null>(null);
  const [rotTraderPass, setRotTraderPass] = useState("");
  const [rotSpectatorPass, setRotSpectatorPass] = useState("");

  const authHeaders = useMemo(
    () => ({
      "Content-Type": "application/json",
      "x-bp-user-id": resolvedUser.id,
      "x-bp-email": resolvedUser.email,
    }),
    [resolvedUser.id, resolvedUser.email]
  );

  const loadState = useCallback(async () => {
    try {
      const res = await fetch("/api/vip-battle/lifecycle", {
        cache: "no-store",
        headers: authHeaders,
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
                  const verifiedAdmin = data?.isAdmin === true && isVipOwnerAdmin(resolvedUser.id, resolvedUser.email);
      setServerIsAdmin(verifiedAdmin);
      if (Array.isArray(data?.battles)) setBattles(data.battles);
      if (Array.isArray(data?.requests)) setRequests(data.requests);
    } catch {}
  }, [authHeaders]);

    useEffect(() => {
    setServerIsAdmin(false);
    void loadState();
    const timer = window.setInterval(() => void loadState(), 5000);
    return () => window.clearInterval(timer);
  }, [loadState]);

  const activeRulesCount = useMemo(() => countActiveVipRules(rules), [rules]);
  const visibleRules = useMemo(
    () => (ruleTab === "ALL" ? VIP_RULE_METAS : VIP_RULE_METAS.filter((m) => m.category === ruleTab)),
    [ruleTab]
  );

  const liveBattles = useMemo(
    () => battles.filter((b) => b.status !== "ENDED" && !b.archived_at),
    [battles]
  );
  const endedBattles = useMemo(
    () => battles.filter((b) => b.status === "ENDED" || Boolean(b.archived_at)),
    [battles]
  );
  const visibleBattles = isAdmin ? battles : userTab === "LIVE" ? liveBattles : endedBattles;

  function toggleRule(key: VipRuleKey) {
    setRules((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !prev[key].enabled },
    }));
  }

  function updateRuleValue(key: VipRuleKey, raw: string) {
    const n = Number(raw);
    setRules((prev) => ({
      ...prev,
      [key]: { ...prev[key], value: Number.isFinite(n) ? n : 0 },
    }));
  }

  function toggleSymbol(sym: string) {
    setSymbols((prev) =>
      prev.includes(sym) ? (prev.length > 1 ? prev.filter((x) => x !== sym) : prev) : [...prev, sym]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || busy) return;
    if (title.trim().length < 3) {
      setStatusMsg("Battle title kam se kam 3 letters ka hona chahiye.");
      return;
    }
    if (!traderPass.trim() || !spectatorPass.trim() || traderPass.trim() === spectatorPass.trim()) {
      setStatusMsg("Trader aur Spectator passcode alag-alag zaroori hain.");
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/vip-battle/admin/battles", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          title: title.trim(),
          tier,
          mode,
          visibility,
          starting_capital_inr: Number(capitalInr) || 100000,
          leverage: Math.max(1, Math.min(2000, Number(leverage) || 100)),
          duration_seconds: Math.max(60, Math.round((Number(durationHours) || 1) * 3600)),
          trader_seat_cap: Math.max(1, Number(traderCap) || 25),
          spectator_seat_cap: Math.max(1, Number(spectatorCap) || 200),
          require_approval: requireApproval,
          allowed_symbols: symbols,
          rules_json: rules,
          trader_pass: traderPass.trim(),
          spectator_pass: spectatorPass.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setStatusMsg(data?.error || "Create failed.");
        return;
      }
      setTitle("");
      setTraderPass("");
      setSpectatorPass("");
      setRules(createDefaultVipRules());
      setShowCreate(false);
      setStatusMsg("Battle created with " + activeRulesCount + " active rules.");
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  async function runLifecycle(battleId: string, action: "START" | "PAUSE" | "RESUME" | "END" | "ARCHIVE_NOW" | "DELETE") {
    if (!isAdmin || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/vip-battle/lifecycle", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ battleId, action }),
      });
      const data = await res.json().catch(() => null);
      setStatusMsg(res.ok ? action + " applied." : data?.error || "Action failed.");
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!joinBattleId || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/vip-battle/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-bp-user-id": actorId },
        body: JSON.stringify({
          mode: "REQUEST",
          battleId: joinBattleId,
          role: joinRole,
          passcode: joinPass.trim(),
          userId: actorId,
          nickname: actorId,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setStatusMsg(data?.error || "Invalid passcode.");
        return;
      }
      setJoinBattleId(null);
      setJoinPass("");
      setStatusMsg("Request status: " + (data?.request?.status || "PENDING"));
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewRequest(requestId: string, decision: "APPROVED" | "REJECTED") {
    if (!isAdmin || busy) return;
    setBusy(true);
    try {
      await fetch("/api/vip-battle/requests", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ mode: "REVIEW", requestId, decision }),
      });
      setStatusMsg("Request " + decision.toLowerCase() + ".");
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 rounded-3xl border border-slate-800 bg-[#080c14] p-5 text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-white">VIP Battles</h1>
          <p className="text-xs text-slate-400">
            {isAdmin ? "Admin command deck active." : "2-tab lobby: Live/Available & Ended VIP Battles."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isAdmin && (
            <>
              <button type="button" onClick={() => setUserTab("LIVE")} className={userTab === "LIVE" ? "rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950" : "rounded-xl bg-slate-900 px-3 py-1.5 text-xs text-slate-300"}>
                Available / Live ({liveBattles.length})
              </button>
              <button type="button" onClick={() => setUserTab("ENDED")} className={userTab === "ENDED" ? "rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950" : "rounded-xl bg-slate-900 px-3 py-1.5 text-xs text-slate-300"}>
                Ended VIP Battles ({endedBattles.length})
              </button>
            </>
          )}
          {isAdmin === true && (
            <button type="button" onClick={() => setShowCreate((v) => !v)} className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950">
              {showCreate ? "Close Builder" : "+ Create Battle"}
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          {statusMsg}
        </div>
      )}

      {isAdmin === true && showCreate && (
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4 rounded-2xl border border-amber-400/25 bg-[#0e1524] p-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Battle Title" className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
            <select value={visibility} onChange={(e) => setVisibility(e.target.value as VisibilityMode)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white">
              <option value="BOTH">BOTH (App + Admin)</option>
              <option value="APP">APP Only</option>
              <option value="ADMIN">ADMIN Only</option>
            </select>
            <select value={tier} onChange={(e) => setTier(e.target.value as "BEGINNER" | "PRO" | "ELITE")} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white">
              <option value="BEGINNER">BEGINNER</option>
              <option value="PRO">PRO</option>
              <option value="ELITE">ELITE</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <label className="space-y-1"><span className="text-slate-400">Capital (INR)</span><input type="number" value={capitalInr} onChange={(e) => setCapitalInr(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
            <label className="space-y-1"><span className="text-slate-400">Leverage (1x-2000x)</span><input type="number" min={1} max={2000} value={leverage} onChange={(e) => setLeverage(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
            <label className="space-y-1"><span className="text-slate-400">Duration (Hours)</span><input type="number" min={0.5} step={0.5} value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
            <label className="space-y-1"><span className="text-slate-400">Trader Seats</span><input type="number" min={1} value={traderCap} onChange={(e) => setTraderCap(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
            <label className="space-y-1"><span className="text-slate-400">Spectator Seats</span><input type="number" min={1} value={spectatorCap} onChange={(e) => setSpectatorCap(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LEVERAGE_PRESETS.map((lv) => (
              <button key={lv} type="button" onClick={() => setLeverage(lv)} className={leverage === lv ? "rounded-lg bg-emerald-400 px-2.5 py-1 text-[11px] font-bold text-slate-950" : "rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300"}>
                {lv}x
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input value={traderPass} onChange={(e) => setTraderPass(e.target.value)} placeholder="Trader Passcode" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <input value={spectatorPass} onChange={(e) => setSpectatorPass(e.target.value)} placeholder="Spectator Passcode" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2">
              <input type="checkbox" checked={requireApproval} onChange={(e) => setRequireApproval(e.target.checked)} />
              <span>Require Admin Approval</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SYMBOL_OPTIONS.map((sym) => (
              <button key={sym} type="button" onClick={() => toggleSymbol(sym)} className={symbols.includes(sym) ? "rounded-lg border border-amber-400/50 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-200" : "rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-400"}>
                {sym}
              </button>
            ))}
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-300">Prop & Risk Rules ({activeRulesCount}/18 Active)</span>
              <div className="flex gap-1.5 text-[11px]">
                {(["ALL", "EXECUTION", "RISK", "TIME_LIMITS"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setRuleTab(t)} className={ruleTab === t ? "rounded-lg bg-slate-700 px-2.5 py-1 text-white" : "rounded-lg bg-slate-900 px-2.5 py-1 text-slate-400"}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {visibleRules.map((meta) => {
                const st = rules[meta.key];
                return (
                  <div key={meta.key} onClick={() => toggleRule(meta.key)} className={st?.enabled ? "flex items-center justify-between gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/10 px-3 py-2 cursor-pointer" : "flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 cursor-pointer"}>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{meta.label}</div>
                      <div className="text-[10px] text-slate-400 truncate">{meta.desc}</div>
                    </div>
                                        <div className="flex items-center gap-2 shrink-0">
                      {meta.hasValue && (
                        <input
                          type="number"
                          value={st?.value ?? meta.defaultValue}
                          disabled={!st?.enabled}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => updateRuleValue(meta.key, e.target.value)}
                          className={st?.enabled ? "w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-right text-xs text-white" : "w-16 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 text-right text-xs text-slate-600 cursor-not-allowed"}
                        />
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRule(meta.key);
                        }}
                        className={st?.enabled ? "rounded-lg bg-emerald-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-950" : "rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-slate-400"}
                      >
                        {st?.enabled ? "ON" : "OFF"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button type="submit" disabled={busy} className="rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-extrabold text-slate-950">
            {busy ? "Creating..." : "Create & Sync Battle"}
          </button>
        </form>
      )}

      {isAdmin === true && requests.filter((r) => r.status === "PENDING").length > 0 && (
        <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#0d1320] p-4">
          <div className="text-xs font-bold text-amber-300">Pending Approval Queue</div>
          {requests
            .filter((r) => r.status === "PENDING")
            .map((req) => (
              <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs">
                <span>{req.nickname} ({req.role}) &rarr; {req.battle_id.slice(0, 8)}</span>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => void handleReviewRequest(req.id, "APPROVED")} className="rounded-lg bg-emerald-400 px-3 py-1 font-bold text-slate-950">Approve</button>
                  <button type="button" onClick={() => void handleReviewRequest(req.id, "REJECTED")} className="rounded-lg bg-rose-500 px-3 py-1 font-bold text-white">Reject</button>
                </div>
              </div>
            ))}
        </div>
      )}

      <div className="space-y-2.5">
        {visibleBattles.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-xs text-slate-400">No battles in this view.</div>
        ) : (
          visibleBattles.map((b) => (
            <div key={b.id} className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1320] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setSelectedBattle(b)} className="text-sm font-bold text-white hover:underline">{b.title}</button>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-amber-300">{b.status || "LOBBY"}</span>
                    <span className="rounded-full bg-slate-900 border border-slate-700 px-2 py-0.5 font-mono text-[10px] text-emerald-300">{b.leverage || 100}x</span>
                    <span className="rounded-full bg-slate-900 border border-slate-700 px-2 py-0.5 font-mono text-[10px] text-slate-300">{b.visibility || "BOTH"}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">Capital: Rs.{b.starting_capital_inr || 100000} | Rules: {countActiveVipRules(b.rules_json)}/18 | ID: {b.id.slice(0, 8)}</div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {!isAdmin && b.status !== "ENDED" && (
                    <button type="button" onClick={() => { setJoinBattleId(b.id); setJoinPass(""); }} className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950">Enter Passcode</button>
                  )}
                  {isAdmin === true && (
                    <>
                      <button type="button" onClick={() => void runLifecycle(b.id, "START")} className="rounded-lg bg-emerald-400 px-2.5 py-1 font-bold text-slate-950">Start</button>
                      <button type="button" onClick={() => void runLifecycle(b.id, b.status === "PAUSED" ? "RESUME" : "PAUSE")} className="rounded-lg bg-amber-300 px-2.5 py-1 font-bold text-slate-950">{b.status === "PAUSED" ? "Resume" : "Pause"}</button>
                      <button type="button" onClick={() => void runLifecycle(b.id, "END")} className="rounded-lg bg-sky-400 px-2.5 py-1 font-bold text-slate-950">End</button>
                      <button type="button" onClick={() => void runLifecycle(b.id, "ARCHIVE_NOW")} className="rounded-lg bg-slate-700 px-2.5 py-1 font-bold text-white">Move Ended</button>
                      <button type="button" onClick={() => void runLifecycle(b.id, "DELETE")} className="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white">Delete</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {joinBattleId && (
        <form onSubmit={(e) => void handleJoinSubmit(e)} className="space-y-3 rounded-2xl border border-amber-400/40 bg-[#0f172a] p-4 text-xs">
          <div className="font-bold text-white">Join Battle (Admin Approval Required)</div>
          <div className="flex flex-wrap gap-2">
            <select value={joinRole} onChange={(e) => setJoinRole(e.target.value as "TRADER" | "SPECTATOR")} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white">
              <option value="TRADER">TRADER</option>
              <option value="SPECTATOR">SPECTATOR</option>
            </select>
            <input value={joinPass} onChange={(e) => setJoinPass(e.target.value)} placeholder="Enter Passcode" className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            <button type="submit" className="rounded-xl bg-emerald-400 px-4 py-2 font-bold text-slate-950">Request Entry</button>
            <button type="button" onClick={() => setJoinBattleId(null)} className="rounded-xl bg-slate-800 px-3 py-2 text-slate-300">Cancel</button>
          </div>
        </form>
      )}

      {selectedBattle && (
        <div className="space-y-2 rounded-2xl border border-slate-700 bg-[#0b101b] p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">Battle History & Rank Snapshot: {selectedBattle.title}</span>
            <button type="button" onClick={() => setSelectedBattle(null)} className="text-slate-400 hover:text-white">Close</button>
          </div>
          <div className="text-slate-400">Status: {selectedBattle.status || "LOBBY"} | Symbols: {(selectedBattle.allowed_symbols || []).join(", ")}</div>
          <div className="text-slate-400">Active Rules: {countActiveVipRules(selectedBattle.rules_json)}/18 | Settled At: {selectedBattle.settled_at || "Pending"}
              {isAdmin === true && inspectBattleId === b.id && editDraft && (
                <div className="mt-3 space-y-3 rounded-xl border border-slate-700/80 bg-[#0b101b] p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                    <div className="font-bold text-amber-300">
                      Joined: Traders {(b as VipBattleRow & { trader_count?: number }).trader_count ?? 0}/{b.trader_seat_cap ?? 25} | Spectators {(b as VipBattleRow & { spectator_count?: number }).spectator_count ?? 0}/{b.spectator_seat_cap ?? 200}
                    </div>
                    <div className="text-slate-400">
                      Pending Requests: {(b as VipBattleRow & { pending_count?: number }).pending_count ?? 0}
                    </div>
                  </div>

                  {Array.isArray((b as VipBattleRow & { participants?: Array<{ user_id: string; role: string; status: string }> }).participants) &&
                    ((b as VipBattleRow & { participants?: Array<{ user_id: string; role: string; status: string }> }).participants?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(b as VipBattleRow & { participants?: Array<{ user_id: string; role: string; status: string }> }).participants!.map((p, i) => (
                        <span key={`${p.user_id}-${i}`} className="rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-200">
                          {p.user_id} · {p.role} · {p.status}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="grid gap-2 sm:grid-cols-3">
                    <input value={editDraft.title} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} placeholder="Battle Title" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
                    <select value={editDraft.visibility} onChange={(e) => setEditDraft({ ...editDraft, visibility: e.target.value as VisibilityMode })} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white">
                      <option value="BOTH">BOTH</option>
                      <option value="APP">APP</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <input type="number" value={editDraft.leverage} onChange={(e) => setEditDraft({ ...editDraft, leverage: Number(e.target.value) })} placeholder="Leverage" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
                    <input type="number" value={editDraft.starting_capital_inr} onChange={(e) => setEditDraft({ ...editDraft, starting_capital_inr: Number(e.target.value) })} placeholder="Capital INR" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
                    <input type="number" value={editDraft.trader_seat_cap} onChange={(e) => setEditDraft({ ...editDraft, trader_seat_cap: Number(e.target.value) })} placeholder="Trader Seats" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
                    <input type="number" value={editDraft.spectator_seat_cap} onChange={(e) => setEditDraft({ ...editDraft, spectator_seat_cap: Number(e.target.value) })} placeholder="Spectator Seats" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-slate-300">
                      <input type="checkbox" checked={editDraft.require_approval} onChange={(e) => setEditDraft({ ...editDraft, require_approval: e.target.checked })} />
                      Require Admin Approval
                    </label>
                    <button type="button" onClick={() => void handleSaveEdit(b.id)} disabled={busy} className="rounded-lg bg-emerald-400 px-3 py-1.5 font-bold text-slate-950 disabled:opacity-50">
                      Save Changes
                    </button>
                  </div>

                  <div className="grid gap-2 border-t border-slate-800 pt-2 sm:grid-cols-3">
                    <input value={rotTraderPass} onChange={(e) => setRotTraderPass(e.target.value)} placeholder="New Trader Passcode" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
                    <input value={rotSpectatorPass} onChange={(e) => setRotSpectatorPass(e.target.value)} placeholder="New Spectator Passcode" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
                    <button type="button" onClick={() => void handleRotatePass(b.id)} disabled={busy} className="rounded-lg bg-sky-400 px-3 py-1.5 font-bold text-slate-950 disabled:opacity-50">
                      Rotate Passcodes
                    </button>
                  </div>
                </div>
              )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
