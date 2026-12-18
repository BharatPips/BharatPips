"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#090c11] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl bg-[#111622] border border-rose-500/40 p-6 space-y-4">
          <div className="text-xs font-mono text-rose-400">GLOBAL ERROR</div>
          <h1 className="text-lg font-bold text-white">App reload required</h1>
          <pre className="text-xs font-mono bg-[#090c11] border border-[#242d40] rounded-lg p-3 overflow-x-auto text-amber-300 whitespace-pre-wrap">
            {error?.message || "Unknown error"}
          </pre>
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
