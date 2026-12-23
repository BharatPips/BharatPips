"use client";

import React, { useState } from "react";

export interface SpectatorRow {
  rank: number;
  userId: string;
  handle: string;
  equityInr: number;
  returnPct: number;
  status: "ACTIVE" | "BREACHED" | "ELIMINATED";
  rivalryTag?: string | null;
}

export function SpectatorBoard({
  title,
  watchersCount,
  stale,
  lastSyncedLabel,
  ended,
  rows,
}: {
  title: string;
  watchersCount: number;
  stale: boolean;
  lastSyncedLabel: string;
  ended: boolean;
  rows: SpectatorRow[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  function toggleCompare(userId: string) {
    setCompareIds((prev) =>
      prev.includes(userId) ? prev.filter((x) => x !== userId) : [...prev.slice(-1), userId]
    );
  }

  const selected = rows.find((r) => r.userId === selectedId) ?? null;
  const podium = rows.filter((r) => r.status === "ACTIVE").slice(0, 3);

  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#07090D] p-4 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0E131B] px-4 py-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-purple-300">Read-Only Arena</p>
          <h2 className="text-lg font-semibold">{title}</h2>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span>👀 {watchersCount} watching</span>
          <span className={stale ? "text-amber-300" : "text-emerald-400"}>
            {stale ? `STALE · ${lastSyncedLabel}` : `SYNCED · ${lastSyncedLabel}`}
          </span>
        </div>
      </header>

      {ended && podium.length > 0 && (
        <div className="grid gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 sm:grid-cols-3">
          {[podium[2], podium[1], podium[0]].filter(Boolean).map((p, idx) => (
            <div key={p.userId} className="rounded-xl border border-white/15 bg-[#090D14] p-3 text-center">
              <p className="font-mono text-xs text-amber-300">#{idx === 0 ? 3 : idx === 1 ? 2 : 1}</p>
              <p className="text-sm font-bold">{p.handle}</p>
              <p className="font-mono text-xs text-emerald-400">+{p.returnPct}%</p>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {rows.map((r) => (
          <div
            key={r.userId}
            onClick={() => setSelectedId(r.userId)}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs transition-all ${
              r.status !== "ACTIVE"
                ? "border-rose-500/60 bg-rose-950/40 text-rose-200"
                : "border-white/10 bg-[#0E131B] hover:border-cyan-400/40"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-amber-300">#{r.rank}</span>
              <span className="font-semibold">{r.handle}</span>
              {r.status !== "ACTIVE" && (
                <span className="rounded bg-rose-500/25 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                  OUT · BREACHED
                </span>
              )}
              {r.rivalryTag && (
                <span className="rounded bg-cyan-400/20 px-2 py-0.5 text-[10px] text-cyan-200">
                  {r.rivalryTag}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span>₹{r.equityInr.toFixed(0)}</span>
              <span className={r.returnPct >= 0 ? "text-emerald-400" : "text-rose-400"}>
                {r.returnPct >= 0 ? "+" : ""}{r.returnPct}%
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCompare(r.userId);
                }}
                className={`rounded border px-2 py-0.5 text-[10px] ${compareIds.includes(r.userId) ? "border-cyan-400 text-cyan-200" : "border-white/15 text-slate-400"}`}
              >
                Compare
              </button>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div className="rounded-xl border border-white/15 bg-[#0E131B] p-4 text-xs">
          <p className="font-semibold text-cyan-300">Drill-Down: {selected.handle}</p>
          <p className="mt-1 text-slate-300">Equity ₹{selected.equityInr.toFixed(0)} · Return {selected.returnPct}% · Status {selected.status}</p>
          {compareIds.length === 2 && (
            <p className="mt-1 text-amber-200">Comparing: {compareIds.join(" vs ")}</p>
          )}
        </div>
      )}
    </section>
  );
}