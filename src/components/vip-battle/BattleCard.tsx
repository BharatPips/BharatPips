"use client";

import { Trophy, Timer } from "lucide-react";
import type { VipBattleRow, VipParticipantRow, VipJoinRequestRow } from "./types";

interface Props {
  battle: VipBattleRow;
  isAdmin: boolean;
  myParticipant?: VipParticipantRow | null;
  myRequest?: VipJoinRequestRow | null;
  onSelect: (b: VipBattleRow) => void;
  onJoin: (b: VipBattleRow) => void;
  onEnterRoom?: (b: VipBattleRow, p: VipParticipantRow) => void;
  onSpectate?: (b: VipBattleRow) => void;
  onLifecycle?: (b: VipBattleRow, action: "START" | "PAUSE" | "RESUME" | "END" | "ARCHIVE" | "CANCEL" | "DELETE") => void;
  busy?: boolean;
}

const STATUS_COLOR: Record<string, string> = {
  LOBBY: "bg-slate-800 text-amber-300",
  LIVE: "bg-emerald-500/20 text-emerald-300",
  PAUSED: "bg-amber-500/20 text-amber-300",
  LOCKING: "bg-rose-500/20 text-rose-300",
  ENDED: "bg-slate-700 text-slate-300",
  ARCHIVED: "bg-slate-800 text-slate-400",
  CANCELLED: "bg-rose-900/40 text-rose-300",
};

export function BattleCard({ battle: b, isAdmin, myParticipant, myRequest, onSelect, onJoin, onEnterRoom, onSpectate, onLifecycle, busy }: Props) {
  const pending = Boolean(myRequest && myRequest.status === "PENDING");
  const canJoin = !myParticipant && !pending && (b.status === "LOBBY" || b.status === "LIVE");
  const canSpectate = isAdmin && (b.status === "LOBBY" || b.status === "LIVE" || b.status === "PAUSED" || b.status === "LOCKING");

  return (
    <div className="vip-card space-y-3 rounded-2xl p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => onSelect(b)} className="text-sm font-bold text-white hover:underline truncate">
              {b.title}
            </button>
            <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${STATUS_COLOR[b.status] || "bg-slate-800 text-slate-300"}`}>{b.status}</span>
            <span className="vip-live-glow rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-extrabold text-emerald-300">{b.leverage}x</span>
            <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300">{b.visibility}</span>
            {b.entry_fee_bp > 0 && (
              <>
                <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">Entry: {b.entry_fee_bp} BP</span>
                <span className="rounded-full border border-yellow-400/40 bg-yellow-400/15 px-2 py-0.5 font-mono text-[10px] text-yellow-200"><Trophy className="w-3 h-3 inline" /> Pool: {(b.entry_fee_bp * b.trader_seat_cap).toLocaleString()} BP</span>
              </>
            )}
            {b.status === "LIVE" && b.ends_at && (() => {
              const rem = Math.max(0, Math.floor((new Date(b.ends_at).getTime() - Date.now()) / 1000));
              const h = Math.floor(rem / 3600);
              const m = Math.floor((rem % 3600) / 60);
              const s = rem % 60;
              return (
                <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${rem <= 300 ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse" : "bg-slate-900 border border-slate-700 text-white"}`}>
                  <Timer className="w-3 h-3 inline" /> {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
                </span>
              );
            })()}
            {myParticipant && (
              <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${myParticipant.role === "TRADER" ? "bg-emerald-500/20 text-emerald-300" : "bg-sky-500/20 text-sky-300"}`}>
                JOINED as {myParticipant.role}
              </span>
            )}
            {pending && !myParticipant && (
              <span className="rounded-full border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200 animate-pulse">
                PENDING APPROVAL
              </span>
            )}
          </div>
          <div className="trader-num text-[11px] text-slate-400">
            Capital: ${Number(b.starting_capital_inr).toLocaleString(undefined, { maximumFractionDigits: 2 })} | Duration: {Math.round(b.duration_seconds / 60)}m | Seats: T {b.trader_seat_cap} / S {b.spectator_seat_cap}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {canSpectate && onSpectate && (
            <button type="button" onClick={() => onSpectate(b)} className="rounded-lg bg-sky-500 px-2.5 py-1.5 font-bold text-white">
              Spectate
            </button>
          )}
          {myParticipant && onEnterRoom && (
            <button type="button" onClick={() => onEnterRoom(b, myParticipant)} className="rounded-lg bg-emerald-400 px-3 py-1.5 font-bold text-slate-950">
              Enter Room
            </button>
          )}
          {pending && !myParticipant && (
            <span className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 font-bold text-amber-300 cursor-default">
              Awaiting Admin
            </span>
          )}
          {canJoin && (
            <button type="button" onClick={() => onJoin(b)} className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950">Join</button>
          )}
          {isAdmin && onLifecycle && (
            <>
              {b.status === "LOBBY" && <button type="button" disabled={busy} onClick={() => onLifecycle(b, "START")} className="rounded-lg bg-emerald-400 px-2.5 py-1 font-bold text-slate-950">Start</button>}
              {b.status === "LIVE" && (
                <>
                  <button type="button" disabled={busy} onClick={() => onLifecycle(b, "PAUSE")} className="rounded-lg bg-amber-300 px-2.5 py-1 font-bold text-slate-950">Pause</button>
                  <button type="button" disabled={busy} onClick={() => onLifecycle(b, "END")} className="rounded-lg bg-sky-400 px-2.5 py-1 font-bold text-slate-950">End</button>
                </>
              )}
              {b.status === "PAUSED" && <button type="button" disabled={busy} onClick={() => onLifecycle(b, "RESUME")} className="rounded-lg bg-emerald-400 px-2.5 py-1 font-bold text-slate-950">Resume</button>}
              {(b.status === "ENDED" || b.status === "ARCHIVED") && <button type="button" disabled={busy} onClick={() => onLifecycle(b, "ARCHIVE")} className="rounded-lg bg-slate-700 px-2.5 py-1 font-bold text-white">Archive</button>}
              {b.status !== "ENDED" && b.status !== "ARCHIVED" && b.status !== "CANCELLED" && <button type="button" disabled={busy} onClick={() => onLifecycle(b, "CANCEL")} className="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white">Cancel</button>}
              <button type="button" disabled={busy} onClick={() => onLifecycle(b, "DELETE")} className="rounded-lg bg-rose-800 px-2.5 py-1 font-bold text-white">Del</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
