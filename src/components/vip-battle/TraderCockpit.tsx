"use client";

import React, { useState } from "react";

export interface TraderRow {
  rank: number;
  handle: string;
  returnPct: number;
  status: "ACTIVE" | "BREACHED" | "ELIMINATED";
  isMe?: boolean;
}

export function TraderCockpit({
  fixedId,
  nickname,
  status,
  stale,
  lastSyncedLabel,
  balanceInr,
  equityInr,
  usedMarginInr,
  slGraceSec,
  rankBoard,
  onPlaceOrder,
}: {
  fixedId: string;
  nickname: string;
  status: "ACTIVE" | "BREACHED" | "ELIMINATED";
  stale: boolean;
  lastSyncedLabel: string;
  balanceInr: number;
  equityInr: number;
  usedMarginInr: number;
  slGraceSec?: number | null;
  rankBoard: TraderRow[];
  onPlaceOrder: (payload: { symbol: string; side: "BUY" | "SELL"; lot: number }) => Promise<void>;
}) {
  const [symbol, setSymbol] = useState("XAUUSD");
  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [lot, setLot] = useState(1);
  const canTrade = status === "ACTIVE";
  const freeMargin = Math.max(0, equityInr - usedMarginInr);

  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#07090D] p-4 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0E131B] px-4 py-3">
        <div>
          <p className="font-mono text-xs text-cyan-300">{fixedId} · {nickname}</p>
          <h2 className="text-lg font-semibold">VIP Trader Cockpit</h2>
        </div>
        <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
          <span>BAL ₹{balanceInr.toFixed(0)}</span>
          <span>EQ ₹{equityInr.toFixed(0)}</span>
          <span>FREE ₹{freeMargin.toFixed(0)}</span>
          <span className={stale ? "text-amber-300" : "text-emerald-400"}>
            {stale ? `STALE · ${lastSyncedLabel}` : "LIVE"}
          </span>
        </div>
      </header>

      {!canTrade && (
        <div className="rounded-xl border border-rose-500/60 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          <strong>OUT · BREACHED</strong> — Trading locked. Identity stays TRADER; use Spectator Pass to watch.
        </div>
      )}

      {typeof slGraceSec === "number" && canTrade && (
        <div className={`rounded-xl border px-4 py-2 text-xs ${slGraceSec <= 30 ? "animate-pulse border-rose-500/70 bg-rose-500/15 text-rose-200" : "border-amber-400/50 bg-amber-500/10 text-amber-200"}`}>
          180s SL Grace: <strong>{slGraceSec}s</strong> left to attach Stop Loss.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#0E131B] p-4 lg:col-span-6">
          <div className="flex flex-wrap gap-2">
            {["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSymbol(s)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-xs ${symbol === s ? "border-cyan-400 bg-cyan-400/20 text-cyan-200" : "border-white/10 text-slate-400"}`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex h-52 items-center justify-center rounded-xl border border-white/10 bg-[#090D14] font-mono text-xs text-slate-400">
            Server-Synced Chart ({symbol}) · Own Entry/SL/TP Only
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canTrade) onPlaceOrder({ symbol, side, lot });
          }}
          className="space-y-3 rounded-xl border border-white/10 bg-[#0E131B] p-4 lg:col-span-3"
        >
          <h3 className="text-sm font-semibold">Order Ticket</h3>
          <div className="grid grid-cols-2 gap-2">
            {(["BUY", "SELL"] as const).map((d) => (
              <button
                key={d}
                type="button"
                disabled={!canTrade}
                onClick={() => setSide(d)}
                className={`rounded-lg py-2 text-xs font-bold ${side === d ? (d === "BUY" ? "bg-emerald-400 text-slate-950" : "bg-rose-500 text-white") : "border border-white/10"}`}
              >
                {d}
              </button>
            ))}
          </div>
          <input
            type="number"
            min="0.1"
            step="0.1"
            disabled={!canTrade}
            value={lot}
            onChange={(e) => setLot(Number(e.target.value) || 0.1)}
            className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 font-mono text-xs text-white"
          />
          <button
            type="submit"
            disabled={!canTrade}
            className="w-full rounded-lg bg-cyan-400 py-2 text-xs font-bold text-slate-950 disabled:opacity-40"
          >
            {canTrade ? `Submit ${side}` : "Locked"}
          </button>
        </form>

        <aside className="space-y-2 rounded-xl border border-white/10 bg-[#0E131B] p-4 lg:col-span-3">
          <div className="flex justify-between text-xs">
            <h3 className="font-semibold">VIP Rank Board</h3>
            <span className="text-[10px] text-slate-400">Trades Hidden</span>
          </div>
          {rankBoard.map((r) => (
            <div
              key={`${r.rank}-${r.handle}`}
              className={`flex justify-between rounded-lg border px-3 py-2 text-xs ${r.status !== "ACTIVE" ? "border-rose-500/40 bg-rose-950/30 text-rose-200" : r.isMe ? "border-cyan-400/50 bg-cyan-500/10" : "border-white/10 bg-[#090D14]"}`}
            >
              <span>#{r.rank} {r.handle} {r.status !== "ACTIVE" ? "· OUT" : ""}</span>
              <span className="font-mono">{r.returnPct >= 0 ? "+" : ""}{r.returnPct}%</span>
            </div>
          ))}
        </aside>
      </div>
    </section>
  );
}