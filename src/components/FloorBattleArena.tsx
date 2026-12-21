"use client";
import React, { useMemo, useState } from "react";
import { BattleParticipant, BattleStatus, BattleTrade, sortTradersBreachLast, BattleBreachRules, DEFAULT_BATTLE_BREACH_RULES, evaluateAccountBreach } from "@/lib/vipBattleMath";
import { BattlePositionTicket } from "./BattlePositionTicket";

interface Props {
  userId?: string;
  displayName?: string;
  isAdmin?: boolean;
  onNotify?: (msg: string, type?: "ok" | "err" | "warn") => void;
  title?: string;
  status?: BattleStatus;
  leverage?: number;
  countdownLabel?: string;
  viewerRole?: "TRADER" | "SPECTATOR" | "ADMIN";
  effectiveRole?: "TRADER" | "SPECTATOR" | "ADMIN";
  me?: BattleParticipant | null;
  participants?: BattleParticipant[];
  trades?: BattleTrade[];
  visibility?: "APP" | "ADMIN" | "BOTH";
  onChangeVisibility?: (next: "APP" | "ADMIN" | "BOTH") => void;
  onCreateBattle?: (payload: { title: string; leverage: number; durationMinutes: number; capitalInr: number; visibility: "APP" | "ADMIN" | "BOTH" }) => void;
  onSettleNow?: () => void;
  onCloseBattle?: () => void;
  onRemoveBattle?: () => void;
  onConfirmSlTp?: (tradeId: string, slPrice: number | null, tpPrice: number | null) => void;
  onCloseTrade?: (tradeId: string) => void;
}

const fmtInr = (n: number) =>
  "\u20B9" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function FloorBattleArena({
  userId = "guest",
  displayName = "Trader",
  isAdmin = false,
  onNotify,
  title = "VIP Floor Battle",
  status = "LIVE",
  leverage = 10,
  countdownLabel = "LIVE",
  viewerRole,
  effectiveRole,
  me = null,
  participants = [],
  trades = [],
  visibility = "BOTH",
  onChangeVisibility,
  onCreateBattle,
  onSettleNow,
  onCloseBattle,
  onRemoveBattle,
  onConfirmSlTp = () => {},
  onCloseTrade = () => {},
}: Props) {
  void userId;
  void displayName;
  void onNotify;
  const role: "TRADER" | "SPECTATOR" | "ADMIN" = effectiveRole || viewerRole || (isAdmin ? "ADMIN" : "TRADER");
  const [focusedUserId, setFocusedUserId] = useState<string>(me?.userId || "");
  const [rules, setRules] = useState<BattleBreachRules>(DEFAULT_BATTLE_BREACH_RULES);
  const [showRules, setShowRules] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [draftTitle, setDraftTitle] = useState("VIP Floor Battle");
  const [draftLeverage, setDraftLeverage] = useState(10);
  const [draftMinutes, setDraftMinutes] = useState(60);
  const [draftCapital, setDraftCapital] = useState(100000);
  const [draftVisibility, setDraftVisibility] = useState<"APP" | "ADMIN" | "BOTH">("BOTH");
  const orderedRanks = useMemo(() => sortTradersBreachLast, BattleBreachRules, DEFAULT_BATTLE_BREACH_RULES, evaluateAccountBreach(participants.filter((p) => p.role === "TRADER")), [participants]);
  const focusedTrader = orderedRanks.find((p: BattleParticipant) => p.userId === focusedUserId) || orderedRanks[0] || null;
  const focusedTrades = useMemo(() => (focusedTrader ? trades.filter((t) => t.userId === focusedTrader.userId) : []), [trades, focusedTrader]);
  const isBreached = me?.status === "BREACHED";

  return (
    <div className="space-y-4 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#090d14] p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              FLOOR BATTLE · {leverage}x LOCKED
            </span>
            <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-slate-300">
              {status}
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-white">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2 font-mono text-sm font-bold text-emerald-300 tabular-nums">
            {countdownLabel}
          </div>
          {role === "ADMIN" && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 p-1.5 text-xs">
              <select value={visibility} onChange={(e) => onChangeVisibility?.(e.target.value as "APP" | "ADMIN" | "BOTH")} className="rounded-lg bg-[#121824] px-2 py-1 text-white">
                <option value="BOTH">App + Admin</option>
                <option value="APP">App Only</option>
                <option value="ADMIN">Admin Only</option>
              </select>
              <button type="button" onClick={() => setShowRules((v) => !v)} className="rounded-lg border border-white/15 px-2.5 py-1 text-slate-200 hover:bg-white/10">Rules</button>
              <button type="button" onClick={() => setShowCreate((v) => !v)} className="rounded-lg bg-emerald-400 px-2.5 py-1 font-semibold text-slate-950 hover:bg-emerald-300">+ Create</button>
              <button type="button" onClick={onCloseBattle} className="rounded-lg border border-amber-400/30 px-2.5 py-1 text-amber-200 hover:bg-amber-400/10">Close</button>
              <button type="button" onClick={onRemoveBattle} className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-rose-300 hover:bg-rose-500/10">Remove</button>
              <button type="button" onClick={onSettleNow} className="rounded-lg bg-rose-500 px-2.5 py-1 font-semibold text-white hover:bg-rose-400">End & Settle</button>
            </div>
          )}
        </div>
      </div>
      {role === "ADMIN" && showCreate && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-emerald-400/30 bg-[#0c1320] p-4 sm:grid-cols-6">
          <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="Battle title" className="col-span-2 rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white" />
          <input type="number" min={1} max={500} value={draftLeverage} onChange={(e) => setDraftLeverage(Number(e.target.value) || 1)} placeholder="Leverage" className="rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 font-mono text-xs text-white" />
          <input type="number" min={5} max={43200} value={draftMinutes} onChange={(e) => setDraftMinutes(Number(e.target.value) || 60)} placeholder="Minutes (1h-30d)" className="rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 font-mono text-xs text-white" />
          <input type="number" min={1000} step={1000} value={draftCapital} onChange={(e) => setDraftCapital(Number(e.target.value) || 100000)} placeholder="Capital INR" className="rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 font-mono text-xs text-white" />
          <button type="button" onClick={() => { onCreateBattle?.({ title: draftTitle.trim() || "VIP Floor Battle", leverage: Math.max(1, draftLeverage), durationMinutes: Math.max(1, draftMinutes), capitalInr: Math.max(1000, draftCapital), visibility: draftVisibility }); setShowCreate(false); }} className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300">Launch</button>
        </div>
      )}


      {showRules && (
        <div className="rounded-2xl border border-amber-400/25 bg-[#0b1019] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">Breach Rules (Active)</div>
              <div className="text-xs text-slate-400">Live equity breach = instant OUT &amp; locked to last rank.</div>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <label className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1">
                <span className="text-slate-400">Daily DD%</span>
                <input type="number" min={0} max={90} step={0.5} value={rules.maxDailyLossPct} onChange={(e) => setRules((r) => ({ ...r, maxDailyLossPct: Number(e.target.value) || 0 }))} className="w-14 bg-transparent text-right text-white focus:outline-none" />
              </label>
              <label className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1">
                <span className="text-slate-400">Max DD%</span>
                <input type="number" min={0} max={95} step={0.5} value={rules.maxDrawdownPct} onChange={(e) => setRules((r) => ({ ...r, maxDrawdownPct: Number(e.target.value) || 0 }))} className="w-14 bg-transparent text-right text-white focus:outline-none" />
              </label>
              <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
                Floor: {me ? fmtInr(evaluateAccountBreach(me.startingCapitalInr, me.balanceInr, me.equityInr, rules).floorInr) : "--"}
              </span>
            </div>
          </div>
        </div>
      )}
      {me && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <MetricTile label="Balance (Fixed)" value={fmtInr(me.balanceInr)} />
          <MetricTile label="Live Equity" value={fmtInr(me.equityInr)} accent />
          <MetricTile label="Used Margin" value={fmtInr(me.usedMarginInr)} />
          <MetricTile label="Live P&L" value={(me.floatingPnlInr >= 0 ? "+" : "") + fmtInr(me.floatingPnlInr)} tone={me.floatingPnlInr >= 0 ? "pos" : "neg"} />
          <MetricTile label="Overall P&L" value={(me.equityInr - me.startingCapitalInr >= 0 ? "+" : "") + fmtInr(me.equityInr - me.startingCapitalInr)} tone={me.equityInr - me.startingCapitalInr >= 0 ? "pos" : "neg"} />
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="space-y-2 rounded-2xl border border-white/10 bg-[#090d14] p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Rank Board</h3>
            <span className="text-[11px] text-slate-400">Breached = Last Rank</span>
          </div>
          <div className="space-y-1.5">
            {orderedRanks.map((p: BattleParticipant, idx: number) => {
              const out = p.status === "BREACHED" || p.status === "DISQUALIFIED";
              const retPct = p.startingCapitalInr > 0 ? ((p.equityInr - p.startingCapitalInr) / p.startingCapitalInr) * 100 : 0;
              const selected = focusedTrader?.userId === p.userId;
              return (
                <button key={p.userId} type="button" onClick={() => setFocusedUserId(p.userId)} className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${out ? "border-rose-500/30 bg-rose-950/20 opacity-75" : selected ? "border-amber-400/60 bg-amber-400/10" : "border-white/10 bg-[#0d121a] hover:border-white/25"}`}>
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 font-mono text-xs font-bold text-slate-400">{out ? "OUT" : `#${idx + 1}`}</span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">{p.code}</span>
                    <span className="text-sm font-medium text-white">{p.name}</span>
                  </div>
                  <span className={`font-mono text-xs font-semibold tabular-nums ${out ? "text-rose-400" : retPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{out ? "BREACHED" : `${retPct >= 0 ? "+" : ""}${retPct.toFixed(2)}%`}</span>
                </button>
              );
            })}
          </div>
        </section>
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#090d14] p-4 lg:col-span-7">
          {focusedTrader ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <div className="text-xs text-slate-400">Connected Live Telemetry</div>
                  <div className="text-base font-bold text-white">{focusedTrader.code} · {focusedTrader.name}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Live Equity</div>
                  <div className="font-mono text-lg font-bold text-emerald-300 tabular-nums">{fmtInr(focusedTrader.equityInr)}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <MiniStat label="Trades (O/C)" value={`${focusedTrades.length} (${focusedTrader.openCount}/${focusedTrader.closedCount})`} />
                <MiniStat label="W / L" value={`${focusedTrader.wins}W · ${focusedTrader.losses}L`} />
                <MiniStat label="Best / Worst" value={`${fmtInr(focusedTrader.bestTradeInr)} / ${fmtInr(focusedTrader.worstTradeInr)}`} />
                <MiniStat label="Avg Close" value={`${focusedTrader.avgCloseSec}s`} />
              </div>
              <div className="space-y-2">
                {focusedTrades.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-400">No trades recorded for {focusedTrader.code} yet.</div>
                ) : (
                  focusedTrades.map((tr) => (
                    <BattlePositionTicket key={tr.id} trade={tr} locked={status !== "LIVE" || isBreached || role === "SPECTATOR"} onConfirmSlTp={onConfirmSlTp} onCloseManual={onCloseTrade} />
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="py-10 text-center text-sm text-slate-400">Select a trader from the Rank Board.</div>
          )}
        </section>
      </div>
    </div>
  );
}

function MetricTile({ label, value, accent, tone }: { label: string; value: string; accent?: boolean; tone?: "pos" | "neg" }) {
  const color = tone === "pos" ? "text-emerald-400" : tone === "neg" ? "text-rose-400" : accent ? "text-amber-300" : "text-white";
  return (
    <div className="rounded-xl border border-white/10 bg-[#0d121a] p-3">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-sm font-bold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0d121a] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-0.5 font-mono text-xs font-semibold text-white tabular-nums">{value}</div>
    </div>
  );
}
