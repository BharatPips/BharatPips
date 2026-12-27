import { Crown } from "lucide-react";
﻿"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { vipFetch, type VipBattleRow } from "./types";
import { ChatPanel } from "./ChatPanel";

interface RankRow {
  user_id: string;
  nickname: string;
  status: string;
  breachReason?: string | null;
  rank: number;
  balance: number;
  equity: number;
  floatingPnlInr: number;
  realizedPnlInr: number;
  pnlPct: number;
  openCount: number;
  closedCount: number;
  totalTrades: number;
  openTrades: any[];
  closedTrades: any[];
}

interface Props {
  battle: VipBattleRow;
  userId: string;
  nickname: string;
  onUserClick?: (bpId: string) => void;
  isAdmin?: boolean;
}

export function SpectatorRankBoard({ battle, userId, nickname, onUserClick, isAdmin }: Props) {
  const [ranks, setRanks] = useState<RankRow[]>([]);
  const [selected, setSelected] = useState<RankRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const prevRanksRef = useRef<Record<string, number>>({});
  const [deltas, setDeltas] = useState<Record<string, number>>({});

  const isLocked = ["ENDED", "ARCHIVED", "CANCELLED"].includes(battle.status);

  async function load() {
    const r = await vipFetch<{ ranks: RankRow[] }>(`/api/vip-battle/${battle.id}/live-rank`);
    if (r.ok && r.data?.ranks) {
      setRanks(r.data.ranks);
      setErr(null);
    } else if (!r.ok) {
      setErr(r.error || "Rank load failed");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
    if (isLocked) return;
    const t = setInterval(load, 1000);
    return () => clearInterval(t);
  }, [battle.id, isLocked]);

  useEffect(() => {
    if (ranks.length === 0) return;
    const newDeltas: Record<string, number> = {};
    let hasChange = false;
    for (const r of ranks) {
      const prev = prevRanksRef.current[r.user_id];
      if (prev && prev !== r.rank) {
        newDeltas[r.user_id] = prev - r.rank;
        hasChange = true;
      }
    }
    const next: Record<string, number> = {};
    for (const r of ranks) next[r.user_id] = r.rank;
    prevRanksRef.current = next;
    if (hasChange) {
      setDeltas(newDeltas);
      setTimeout(() => setDeltas({}), 3000);
    }
  }, [ranks]);

  async function handleKick(targetUserId: string) {
    if (!isAdmin) return;
    if (!confirm(`Kick ${targetUserId} from battle?`)) return;
    const r = await vipFetch(`/api/vip-battle/${battle.id}/participants`, { method: "DELETE", body: { userId: targetUserId } });
    if (r.ok) await load();
  }

  useEffect(() => {
    if (isLocked) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [isLocked]);

  const remainingSec = useMemo(() => {
    const now = Date.now();
    if (battle.status === "LIVE" && battle.ends_at) return Math.max(0, Math.floor((new Date(battle.ends_at).getTime() - now) / 1000));
    if (battle.status === "PAUSED" && battle.paused_remaining_sec != null) return Number(battle.paused_remaining_sec) || 0;
    if (battle.status === "LOBBY") return Number(battle.duration_seconds) || 0;
    return 0;
  }, [battle.status, battle.ends_at, battle.paused_remaining_sec, battle.duration_seconds, tick]);

  const fmt = (s: number) => {
    const x = Math.max(0, Math.floor(s));
    const h = Math.floor(x / 3600);
    const m = Math.floor((x % 3600) / 60);
    const r = x % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-3 text-xs">
      {err && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 rounded-2xl border border-amber-400/25 bg-gradient-to-b from-[#0e1526] to-[#090d17] p-3 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 font-extrabold text-amber-300">
              <span>Live Rank Board</span>
              {isLocked && (
                <span className="rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                  FINAL LOCKED
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-500">{isLocked ? "Locked" : "Auto-refresh 1s"}</div>
          </div>

          {loading ? (
            <div className="text-slate-400">Loading...</div>
          ) : ranks.length === 0 ? (
            <div className="text-slate-500">Koi trader join nahi hua.</div>
          ) : (
            <div className="space-y-2">
              {ranks.map((r) => {
                const up = r.pnlPct >= 0;
                const medal = r.rank === 1 ? "bg-amber-400 text-slate-950" : r.rank === 2 ? "bg-slate-300 text-slate-950" : r.rank === 3 ? "bg-amber-700 text-white" : "bg-slate-800 text-slate-300";
                return (
                  <div
                    key={r.user_id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelected(r)}
                    onKeyDown={(e) => { if (e.key === "Enter") setSelected(r); }}
                    className="w-full text-left flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/80 px-3 py-2.5 hover:border-amber-400/50 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-extrabold ${medal}`}>#{r.rank}</span>
                      {deltas[r.user_id] && (
                        <span className={`text-[10px] font-extrabold ${deltas[r.user_id] > 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {deltas[r.user_id] > 0 ? `↑${deltas[r.user_id]}` : `↓${Math.abs(deltas[r.user_id])}`}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onUserClick?.(r.user_id); }}
                        className="font-mono text-amber-300 hover:underline font-bold"
                      >
                        #{r.user_id}
                      </button>
                      <span className="text-white truncate max-w-[140px]">{r.nickname}</span>
                      {r.status === "BREACHED" && (
                        <span className="rounded bg-rose-500/20 border border-rose-500/40 px-1.5 py-0.5 text-[9px] font-bold text-rose-300">BREACHED</span>
                      )}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-slate-400">Eq: <span className="text-white font-mono">Rs.{r.equity.toLocaleString()}</span></span>
                      <span className={`font-bold ${up ? "text-emerald-400" : "text-rose-400"}`}>
                        {up ? "+" : ""}{r.pnlPct}%
                      </span>
                      {isAdmin && r.status !== "REFUNDED" && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); void handleKick(r.user_id); }}
                          className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white"
                        >
                          Kick
                        </button>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-3 space-y-1.5">
            <div className="font-extrabold text-amber-300">Battle Info</div>
            <div className="text-slate-400">Status: <span className="text-white font-bold">{battle.status}</span></div>
            <div className="text-slate-400">Leverage: <span className="text-emerald-300">{battle.leverage}x</span></div>
            <div className="text-slate-400">Capital: <span className="text-white">Rs.{battle.starting_capital_inr.toLocaleString()}</span></div>
            <div className="text-slate-400">Traders: <span className="text-white">{ranks.length}</span></div>
            <div className="text-slate-400">Time Left: <span className="text-white font-mono">{isLocked ? "00:00:00 (Locked)" : fmt(remainingSec)}</span></div>
          </div>

          <ChatPanel battleId={battle.id} userId={userId} nickname={nickname} onUserClick={onUserClick} />
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setSelected(null)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto space-y-3 rounded-2xl border border-amber-400/40 bg-[#0f172a] p-5 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="font-bold text-white text-sm">
                #{selected.rank} {selected.nickname}{" "}
                <button type="button" onClick={() => onUserClick?.(selected.user_id)} className="font-mono text-amber-300 hover:underline">
                  (#{selected.user_id})
                </button>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-slate-400 text-[10px]">Equity</div>
                <div className="text-white font-bold">Rs.{selected.equity.toLocaleString()}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-slate-400 text-[10px]">Balance</div>
                <div className="text-white font-bold">Rs.{selected.balance.toLocaleString()}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-slate-400 text-[10px]">PnL %</div>
                <div className={selected.pnlPct >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                  {selected.pnlPct >= 0 ? "+" : ""}{selected.pnlPct}%
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-slate-400 text-[10px]">Total Trades</div>
                <div className="text-white font-bold">{selected.totalTrades} ({selected.openCount} open)</div>
              </div>
            </div>

            <div>
              <div className="font-bold text-amber-300 mb-1">Recent Closed Trades</div>
              {selected.closedTrades.length === 0 ? (
                <div className="text-slate-500">Koi closed trade nahi.</div>
              ) : (
                <div className="space-y-1">
                  {selected.closedTrades.slice(0, 10).map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
                      <span>
                        <span className={t.side === "BUY" ? "text-emerald-400" : "text-rose-400"}>{t.side}</span>{" "}
                        {t.symbol} {t.lotSize} @ {t.entryPrice} → {t.exitPrice}
                      </span>
                      <span className={Number(t.realizedPnlInr) >= 0 ? "text-emerald-400" : "text-rose-400"}>Rs.{t.realizedPnlInr}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

