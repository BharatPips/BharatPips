"use client";

import React, { useState } from "react";
import { BattleTrade, computeTradeFloatingPnl } from "@/lib/vipBattleMath";

interface Props {
  trade: BattleTrade;
  locked: boolean;
  onConfirmSlTp: (tradeId: string, slPrice: number | null, tpPrice: number | null) => void;
  onCloseManual: (tradeId: string) => void;
}

export function BattlePositionTicket({
  trade,
  locked,
  onConfirmSlTp,
  onCloseManual,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [slDraft, setSlDraft] = useState(trade.slPrice != null ? String(trade.slPrice) : "");
  const [tpDraft, setTpDraft] = useState(trade.tpPrice != null ? String(trade.tpPrice) : "");

  const pnl = computeTradeFloatingPnl(trade);
  const positive = pnl >= 0;

  const handleConfirm = () => {
    const sl = slDraft.trim() === "" ? null : Number(slDraft);
    const tp = tpDraft.trim() === "" ? null : Number(tpDraft);
    if (sl !== null && Number.isNaN(sl)) return;
    if (tp !== null && Number.isNaN(tp)) return;
    onConfirmSlTp(trade.id, sl, tp);
    setEditing(false);
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d121a] p-3 transition hover:border-amber-400/40">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
              trade.side === "BUY"
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-rose-500/15 text-rose-300"
            }`}
          >
            {trade.side}
          </span>
          <span className="text-sm font-semibold text-white">{trade.symbol}</span>
          <span className="text-xs text-slate-400">{trade.lots} lot</span>
        </div>

        <div className="text-right font-mono text-sm font-semibold tabular-nums">
          <span className={positive ? "text-emerald-400" : "text-rose-400"}>
            {positive ? "+" : ""}₹{pnl.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          Entry {trade.entryPrice} · Mark{" "}
          <strong className="text-slate-200 tabular-nums">{trade.markPrice}</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={locked}
            onClick={() => {
              setSlDraft(trade.slPrice != null ? String(trade.slPrice) : "");
              setTpDraft(trade.tpPrice != null ? String(trade.tpPrice) : "");
              setEditing((v) => !v);
            }}
            className="rounded-md border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 font-medium text-amber-200 disabled:opacity-40"
          >
            SL {trade.slPrice ?? "—"} · TP {trade.tpPrice ?? "—"}
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => onCloseManual(trade.id)}
            className="rounded-md border border-white/15 px-2 py-0.5 text-slate-200 hover:bg-white/10 disabled:opacity-40"
          >
            Close
          </button>
        </div>
      </div>

      {editing && !locked && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
          <input
            type="number"
            step="any"
            value={slDraft}
            onChange={(e) => setSlDraft(e.target.value)}
            placeholder="Stop Loss"
            className="w-28 rounded-lg border border-white/15 bg-black/60 px-2 py-1 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
          />
          <input
            type="number"
            step="any"
            value={tpDraft}
            onChange={(e) => setTpDraft(e.target.value)}
            placeholder="Take Profit"
            className="w-28 rounded-lg border border-white/15 bg-black/60 px-2 py-1 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-lg bg-emerald-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-300"
          >
            Confirm
          </button>
        </div>
      )}
    </div>
  );
}
