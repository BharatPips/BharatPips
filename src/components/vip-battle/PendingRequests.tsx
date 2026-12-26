"use client";

import type { VipJoinRequestRow } from "./types";

interface Props {
  requests: VipJoinRequestRow[];
  onReview: (requestId: string, decision: "APPROVED" | "REJECTED") => void;
  busy?: boolean;
}

export function PendingRequests({ requests, onReview, busy }: Props) {
  const pending = requests.filter((r) => r.status === "PENDING");
  if (pending.length === 0) return null;
  return (
    <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#0d1320] p-4 text-xs">
      <div className="font-bold text-amber-300">Pending Requests ({pending.length})</div>
      {pending.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
          <span>
            <span className="font-mono text-amber-300">{r.user_id}</span>{" "}
            <span className="text-white">({r.nickname})</span>{" "}
            <span className="text-slate-400">→ {r.role}</span>
          </span>
          <div className="flex gap-1.5">
            <button type="button" disabled={busy} onClick={() => onReview(r.id, "APPROVED")} className="rounded-lg bg-emerald-400 px-3 py-1 font-bold text-slate-950">Approve</button>
            <button type="button" disabled={busy} onClick={() => onReview(r.id, "REJECTED")} className="rounded-lg bg-rose-500 px-3 py-1 font-bold text-white">Reject</button>
          </div>
        </div>
      ))}
    </div>
  );
}
