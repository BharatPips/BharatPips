"use client";

import { useState } from "react";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";

export default function VipBattlePage(props: {
  currentUserId?: string;
  currentUserEmail?: string;
}) {
  const isAdmin = isVipOwnerAdmin(props.currentUserId, props.currentUserEmail);
  const [showAdmin, setShowAdmin] = useState(false);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0b0f18] p-6 text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-white">VIP Battles</h1>
          <p className="text-xs text-slate-400">Step 1: Strict owner-only admin gate.</p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAdmin((v) => !v)}
            className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            {showAdmin ? "Hide Admin" : "Admin Controls"}
          </button>
        )}
      </div>

      {isAdmin && showAdmin && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          Admin unlocked for BP001 / bharatpipsofficial@gmail.com.
        </div>
      )}
    </div>
  );
}