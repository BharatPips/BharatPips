"use client";

import React, { useEffect, useState } from "react";

const PRESETS = [1, 2, 5, 10, 20, 25, 50, 100];

export function LeverageManagerCard() {
  const [leverage, setLeverage] = useState<string>("10");
  const [currentLeverage, setCurrentLeverage] = useState<number>(10);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function loadLeverage() {
    try {
      const res = await fetch("/api/admin/leverage", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      const val = Number(data?.leverage || 10);
      setCurrentLeverage(val);
      setLeverage(String(val));
    } catch {}
  }

  useEffect(() => {
    void loadLeverage();
  }, []);

  async function saveLeverage(nextVal: number) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/leverage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leverage: nextVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data?.error || "Save nahi hua");
        return;
      }
      setCurrentLeverage(Number(data.leverage));
      setLeverage(String(data.leverage));
      setMsg(`Global leverage updated to ${data.leverage}x (charts ke naye trades par apply hoga).`);
      window.dispatchEvent(new CustomEvent("bp:leverage-updated", { detail: { leverage: Number(data.leverage) } }));
    } catch (e: any) {
      setErr(e?.message || "Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white">Global Trading Leverage (Admin Only)</h3>
          <p className="text-xs text-slate-400">
            Users ko leverage option nahi dikhega. Yahan se set kiye gaye leverage par charts ke naye trades aur Required Capital calculate honge.
          </p>
        </div>
        <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-mono font-bold text-emerald-300">
          Active: {currentLeverage}x
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            disabled={busy}
            onClick={() => void saveLeverage(p)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold transition ${
              currentLeverage === p
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                : "border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {p}x
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="number"
          min={1}
          max={500}
          step="1"
          value={leverage}
          onChange={(e) => setLeverage(e.target.value)}
          placeholder="Custom leverage (e.g. 15)"
          className="w-44 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void saveLeverage(Number(leverage || 10))}
          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          {busy ? "Saving..." : "Update Leverage"}
        </button>
        {err && <span className="text-xs font-semibold text-amber-300">{err}</span>}
        {msg && <span className="text-xs font-semibold text-emerald-300">{msg}</span>}
      </div>
    </div>
  );
}
