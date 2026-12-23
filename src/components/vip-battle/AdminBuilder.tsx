"use client";

import React, { useMemo, useState } from "react";

export interface AuditEntry {
  id: string;
  action: string;
  actorId: string;
  time: string;
}

export function AdminBuilder({
  battleId,
  status,
  joinedCount,
  seatCap,
  symbols,
  auditLogs,
  onAction,
}: {
  battleId: string;
  status: "LOBBY" | "LIVE" | "PAUSED" | "LOCKING" | "ENDED";
  joinedCount: number;
  seatCap: number;
  symbols: string[];
  auditLogs: AuditEntry[];
  onAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
}) {
  const [traderPass, setTraderPass] = useState("TRD-8842");
  const [spectatorPass, setSpectatorPass] = useState("SPC-3910");
  const [copied, setCopied] = useState<string | null>(null);

  const isLocked = status !== "LOBBY";
  const checklist = useMemo(
    () => [
      { label: "Trader & Spectator passes set", ok: traderPass.length >= 4 && spectatorPass.length >= 4 },
      { label: "At least 1 locked asset active", ok: symbols.length > 0 },
      { label: "Seat cap configured", ok: seatCap >= joinedCount },
    ],
    [traderPass, spectatorPass, symbols.length, seatCap, joinedCount]
  );
  const canStart = checklist.every((c) => c.ok);

  function genPass(prefix: string) {
    const code = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    if (prefix === "TRD") setTraderPass(code);
    else setSpectatorPass(code);
  }

  async function copyText(tag: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(tag);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#07090D] p-4 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0E131B] px-4 py-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-amber-300">Host Control · {status}</p>
          <h2 className="text-lg font-semibold">VIP Battle Admin Builder</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!canStart || status !== "LOBBY"}
            onClick={() => onAction("START_LIVE")}
            className="rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
          >
            Start Battle
          </button>
          <button
            type="button"
            onClick={() => onAction(status === "PAUSED" ? "RESUME" : "PAUSE")}
            className="rounded-lg border border-amber-400/50 px-3 py-1.5 text-xs text-amber-200"
          >
            {status === "PAUSED" ? "Resume" : "Pause"}
          </button>
          <button
            type="button"
            onClick={() => onAction("END_SETTLE")}
            className="rounded-lg border border-rose-400/50 px-3 py-1.5 text-xs text-rose-200"
          >
            End & Settle
          </button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Quick Pass Generator + Invite Link */}
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#0E131B] p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Passes & Invite</h3>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-slate-300">{traderPass}</span>
            <button type="button" onClick={() => genPass("TRD")} className="rounded border border-white/15 px-2 py-0.5">Gen</button>
            <button type="button" onClick={() => copyText("TRD", traderPass)} className="rounded border border-white/15 px-2 py-0.5">
              {copied === "TRD" ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-slate-300">{spectatorPass}</span>
            <button type="button" onClick={() => genPass("SPC")} className="rounded border border-white/15 px-2 py-0.5">Gen</button>
            <button type="button" onClick={() => copyText("SPC", spectatorPass)} className="rounded border border-white/15 px-2 py-0.5">
              {copied === "SPC" ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#090D14] px-3 py-2 text-xs">
            <span className="font-mono text-slate-300">{joinedCount} / {seatCap} seats</span>
            <button
              type="button"
              onClick={() => copyText("LINK", `/vip-battle?battleId=${battleId}`)}
              className="rounded bg-cyan-400/20 px-2 py-1 text-cyan-200"
            >
              {copied === "LINK" ? "Link Copied" : "Copy Invite"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onAction("ROTATE_PASS", { traderPass, spectatorPass })}
            className="w-full rounded-lg border border-white/15 py-1.5 text-xs text-slate-200"
          >
            Rotate Passes
          </button>
          {isLocked && <p className="text-[11px] text-amber-300">Rules locked (post-LOBBY).</p>}
        </div>

        {/* Pre-Start Readiness Checklist */}
        <div className="space-y-2 rounded-xl border border-white/10 bg-[#0E131B] p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Readiness Checklist</h3>
          {checklist.map((item) => (
            <div key={item.label} className="flex items-center justify-between rounded-lg border border-white/10 bg-[#090D14] px-3 py-2 text-xs">
              <span>{item.label}</span>
              <span className={item.ok ? "text-emerald-400" : "text-rose-400"}>{item.ok ? "READY" : "MISSING"}</span>
            </div>
          ))}
        </div>

        {/* Recent Audit Strip (Last 3) */}
        <div className="space-y-2 rounded-xl border border-white/10 bg-[#0E131B] p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Recent Audit</h3>
          {auditLogs.slice(0, 3).map((a) => (
            <div key={a.id} className="rounded-lg border border-white/10 bg-[#090D14] px-3 py-2 text-xs">
              <div className="flex justify-between font-mono">
                <span className="text-amber-300">{a.action}</span>
                <span className="text-slate-500">{a.time}</span>
              </div>
              <p className="text-[11px] text-slate-400">Actor: {a.actorId}</p>
            </div>
          ))}
          {!auditLogs.length && <p className="text-xs text-slate-500">No admin actions yet.</p>}
        </div>
      </div>
    </section>
  );
}