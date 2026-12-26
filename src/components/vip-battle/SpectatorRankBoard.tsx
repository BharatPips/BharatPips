"use client";

import { useEffect, useMemo, useState } from "react";
import { vipFetch, type VipBattleRow } from "./types";
import { ChatPanel } from "./ChatPanel";

interface RankRow {
  user_id: string;
  nickname: string;
  status: string;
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
}

export function SpectatorRankBoard({ battle, userId, nickname }: Props) {
  const [ranks, setRanks] = useState<RankRow[]>([]);
  const [selected, setSelected] = useState<RankRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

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
    const t = setInterval(load, 1000);
    return () => clearInterval(t);
  }, [battle.id]);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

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
      {err && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">{err}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0d1320] p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-amber-300">Live Rank Board (Capital Growth)</div>
            <div className="text-[10px] text-slate-500">Auto-refresh 1s</div>
          </div>

          {loading ? (
            <div className="text-slate-400">Loading...</div>
          ) : ranks.length === 0 ? (
            <div className="text-slate-500">Koi trader join nahi hua.</div>
          ) : (
            <div className="space-y-1.5">
              {ranks.map((r) => {
                const up = r.pnlPct >= 0;
                return (
                  <button
                    key={r.user_id}
                    type="button"
                    onClick={() => setSelected(r)}
                    className="w-full text-left flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 hover:border-amber-400/40"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold ${r.rank === 1 ? "bg-amber-400 text-slate-950" : r.rank === 2 ? "bg-slate-300 text-slate-950" : r.rank === 3 ? "bg-amber-700 text-white" : "bg-slate-800 text-slate-300"}`}>
                        #{r.rank}
                      </span>
                      <span className="font-mono text-amber-300">{r.user_id}</span>
                      <span className="text-white truncate">{r.nickname}</span>
                      {r.status === "BREACHED" && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-300">BREACHED</span>
                      )}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-slate-400">Eq: <span className="text-white font-mono">Rs.{r.equity.toLocaleString()}</span></span>
                      <span className={up ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                        {up ? "+" : ""}{r.pnlPct}%
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-3 space-y-1">
            <div className="font-bold text-amber-300">Battle Info</div>
            <div className="text-slate-400">Status: <span className="text-white">{battle.status}</span></div>
            <div className="text-slate-400">Leverage: <span className="text-emerald-300">{battle.leverage}x</span></div>
            <div className="text-slate-400">Capital: <span className="text-white">Rs.{battle.starting_capital_inr.toLocaleString()}</span></div>
            <div className="text-slate-400">Traders: <span className="text-white">{ranks.length}</span></div><div className="text-slate-400">Time Left: <span className="text-white font-mono">{fmt(remainingSec)}</span></div>
          </div>

          <ChatPanel battleId={battle.id} userId={userId} nickname={nickname} />
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setSelected(null)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto space-y-3 rounded-2xl border border-amber-400/40 bg-[#0f172a] p-5 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="font-bold text-white text-sm">
                #{selected.rank} {selected.nickname} <span className="font-mono text-amber-300">({selected.user_id})</span>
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
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-slate-400 text-[10px]">Realized PnL</div>
                <div className={selected.realizedPnlInr >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                  Rs.{selected.realizedPnlInr}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <div className="text-slate-400 text-[10px]">Floating PnL</div>
                <div className={selected.floatingPnlInr >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                  Rs.{selected.floatingPnlInr}
                </div>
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
                      <span className={Number(t.realizedPnlInr) >= 0 ? "text-emerald-400" : "text-rose-400"}>
                        Rs.{t.realizedPnlInr}
                      </span>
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

