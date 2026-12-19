"use client";

import React from "react";

export function DrawdownAlertModal({
  open,
  title,
  message,
  currentDrawdownPct,
  limitPct,
  onClose,
}: {
  open: boolean;
  title?: string;
  message?: string;
  currentDrawdownPct: number;
  limitPct: number;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#0e1422] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-400">
              Drawdown Limit Hit
            </p>
            <h3 className="mt-1 text-lg font-bold text-white">
              {title || "Account Drawdown Alert"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-100">
          {message ||
            `Aapka drawdown (${currentDrawdownPct.toFixed(2)}%) set ki gayi limit (${limitPct.toFixed(2)}%) ko hit kar chuka hai.`}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
