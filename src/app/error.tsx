"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("BharatPips runtime error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#090c11] text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-lg w-full rounded-2xl bg-[#111622] border border-rose-500/40 p-6 space-y-4">
        <div className="text-xs font-mono text-rose-400">RUNTIME ERROR</div>
        <h1 className="text-lg font-bold text-white">App render crash ho gaya</h1>
        <pre className="text-xs font-mono bg-[#090c11] border border-[#242d40] rounded-lg p-3 overflow-x-auto text-amber-300 whitespace-pre-wrap">
          {error?.message || "Unknown client error"}
        </pre>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
          >
            Retry Render
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.clear();
              sessionStorage.clear();
              window.location.href = "/";
            }}
            className="px-4 py-2 rounded-lg bg-[#171e2e] border border-[#242d40] text-xs font-semibold text-white"
          >
            Reset Session & Reload
          </button>
        </div>
      </div>
    </div>
  );
}
