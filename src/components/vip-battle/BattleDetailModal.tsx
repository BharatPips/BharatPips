"use client";

import { useEffect, useState } from "react";
import type { VipBattleRow, VipParticipantRow, VipSnapshotRow } from "./types";
import { vipFetch } from "./types";
import { VIP_RULE_METAS } from "@/lib/vip-battle/rules";

interface Props {
  battle: VipBattleRow;
  onClose: () => void;
  isAdmin: boolean;
}

export function BattleDetailModal({ battle: b, onClose, isAdmin }: Props) {
  const [participants, setParticipants] = useState<VipParticipantRow[]>([]);
  const [snapshots, setSnapshots] = useState<VipSnapshotRow[]>([]);

  useEffect(() => {
    vipFetch<{ participants: VipParticipantRow[] }>(`/api/vip-battle/${b.id}/participants`)
      .then((r) => setParticipants(r.data?.participants || []));
    if (b.status === "ENDED" || b.status === "ARCHIVED") {
      vipFetch<{ snapshots: VipSnapshotRow[] }>(`/api/vip-battle/${b.id}/snapshot`)
        .then((r) => setSnapshots(r.data?.snapshots || []));
    }
  }, [b.id, b.status]);

  const rules = (b.rules_json || {}) as Record<string, { enabled?: boolean; value?: number }>;
  const activeRules = VIP_RULE_METAS.filter((m) => rules[m.key]?.enabled);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto space-y-3 rounded-2xl border border-amber-400/40 bg-[#0f172a] p-5 text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="font-bold text-white text-sm">{b.title}</div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Status: <span className="text-amber-300">{b.status}</span></div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Capital: <span className="text-white">${Number(b.starting_capital_inr).toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Leverage: <span className="text-emerald-300">{b.leverage}x</span></div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Duration: <span className="text-white">{Math.round(b.duration_seconds / 60)}m</span></div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Trader seats: <span className="text-white">{b.trader_seat_cap}</span></div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Spectator seats: <span className="text-white">{b.spectator_seat_cap}</span></div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Entry fee: <span className="text-amber-300">{b.entry_fee_bp} BP</span></div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Symbols: <span className="text-white">{(b.allowed_symbols || []).join(", ")}</span></div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">Pass version: <span className="text-white">{b.pass_version}</span></div>
        </div>

        <div>
          <div className="font-bold text-amber-300 mb-1">Active Rules ({activeRules.length}/23)</div>
          <div className="flex flex-wrap gap-1">
            {activeRules.length === 0 ? (
              <span className="text-slate-400">Koi rule active nahi.</span>
            ) : (
              activeRules.map((m) => (
                <span key={m.key} className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-200">
                  {m.label}{rules[m.key]?.value ? ` (${rules[m.key]?.value})` : ""}
                </span>
              ))
            )}
          </div>
        </div>

        <div>
          <div className="font-bold text-amber-300 mb-1">Participants ({participants.length})</div>
          {participants.length === 0 ? (
            <div className="text-slate-400">Koi participant nahi.</div>
          ) : (
            <div className="space-y-1">
              {participants.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
                  <span><span className="font-mono text-amber-300">{p.user_id}</span> <span className="text-white">{p.nickname}</span> <span className="text-slate-400">({p.role})</span></span>
                  <span className={p.status === "JOINED" ? "text-emerald-400" : p.status === "BREACHED" ? "text-rose-400" : "text-slate-400"}>{p.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {snapshots.length > 0 && (
          <div>
            <div className="font-bold text-amber-300 mb-1">Final Ranks</div>
            <div className="space-y-1">
              {snapshots.map((r) => (
                <div key={r.user_id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2 py-1">
                  <span>#{r.rank} <span className="font-mono text-amber-300">{r.user_id}</span> <span className="text-white">{r.nickname}</span></span>
                  <span className="text-slate-300">PnL: {r.pnl}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="text-[10px] text-slate-500">Post-end visibility: {b.post_end_visibility}</div>
        )}
      </div>
    </div>
  );
}
