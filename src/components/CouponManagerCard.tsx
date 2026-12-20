"use client";

import React, { useEffect, useState } from "react";
import type { CouponRow } from "@/lib/coupons";

export function CouponManagerCard() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FLAT_INR">("PERCENT");
  const [discountValue, setDiscountValue] = useState("20");
  const [maxDiscountInr, setMaxDiscountInr] = useState("");
  const [minTopupInr, setMinTopupInr] = useState("500");
  const [maxTopupInr, setMaxTopupInr] = useState("");
  const [maxUses, setMaxUses] = useState("100");
  const [perUserLimit, setPerUserLimit] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [okMsg, setOkMsg] = useState("");

  async function loadCoupons() {
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/coupons", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || "Coupons load nahi hue");
        return;
      }
      setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
    } catch (e: any) {
      setErrorMsg(e?.message || "Network error");
    }
  }

  useEffect(() => {
    void loadCoupons();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setOkMsg("");
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discount_type: discountType,
          discount_value: Number(discountValue || 0),
          max_discount_inr: maxDiscountInr ? Number(maxDiscountInr) : null,
          min_topup_inr: Number(minTopupInr || 0),
          max_topup_inr: maxTopupInr ? Number(maxTopupInr) : null,
          max_uses: Number(maxUses || 100),
          per_user_limit: Number(perUserLimit || 1),
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
          is_active: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || "Coupon save nahi hua");
        return;
      }
      setOkMsg(`Saved ${data.coupon?.code} — sabhi users ke liye active hai.`);
      setCode("");
      await loadCoupons();
    } finally {
      setLoading(false);
    }
  }

  async function toggleActive(row: CouponRow) {
    await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: row.code, is_active: !row.is_active }),
    });
    await loadCoupons();
  }

  async function removeCoupon(cCode: string) {
    await fetch(`/api/admin/coupons?code=${encodeURIComponent(cCode)}`, { method: "DELETE" });
    await loadCoupons();
  }

  return (
    <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white">Coupon Manager (% & ₹ Off • Multi-User)</h3>
          <p className="text-xs text-slate-400">
            1 BP = ₹1 top-up rules: min/max amount, max cap, total users limit, per-user limit & expiry.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCoupons()}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
        >
          Refresh
        </button>
      </div>

      <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="CODE (e.g. SAVE20)"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
          required
        />
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FLAT_INR")}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        >
          <option value="PERCENT">% Off</option>
          <option value="FLAT_INR">₹ Off</option>
        </select>
        <input
          type="number"
          min={0}
          step="0.01"
          value={discountValue}
          onChange={(e) => setDiscountValue(e.target.value)}
          placeholder={discountType === "PERCENT" ? "Off %" : "Off ₹"}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          required
        />
        <input
          type="number"
          min={0}
          value={maxDiscountInr}
          onChange={(e) => setMaxDiscountInr(e.target.value)}
          placeholder="Max Cap ₹ (Optional)"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />

        <input
          type="number"
          min={0}
          value={minTopupInr}
          onChange={(e) => setMinTopupInr(e.target.value)}
          placeholder="Min Top-up ₹"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <input
          type="number"
          min={0}
          value={maxTopupInr}
          onChange={(e) => setMaxTopupInr(e.target.value)}
          placeholder="Max Top-up ₹ (Optional)"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <input
          type="number"
          min={1}
          value={maxUses}
          onChange={(e) => setMaxUses(e.target.value)}
          placeholder="Total Users Limit"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <input
          type="datetime-local"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />

        <div className="md:col-span-4 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {loading ? "Saving..." : "Create Coupon"}
          </button>
          <input
            type="number"
            min={1}
            value={perUserLimit}
            onChange={(e) => setPerUserLimit(e.target.value)}
            placeholder="Per User Limit"
            className="w-36 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          {errorMsg && <span className="text-xs font-semibold text-amber-300">{errorMsg}</span>}
          {okMsg && <span className="text-xs font-semibold text-emerald-300">{okMsg}</span>}
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2">Code</th>
              <th className="py-2">Off</th>
              <th className="py-2">Min / Max ₹</th>
              <th className="py-2">Users</th>
              <th className="py-2">Per User</th>
              <th className="py-2">Expiry</th>
              <th className="py-2">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.code} className="border-b border-slate-900">
                <td className="py-2 font-mono font-bold text-white">{c.code}</td>
                <td className="py-2">
                  {c.discount_type === "PERCENT" ? `${c.discount_value}% Off` : `₹${c.discount_value} Off`}
                  {c.max_discount_inr ? ` (cap ₹${c.max_discount_inr})` : ""}
                </td>
                <td className="py-2">
                  ₹{Number(c.min_topup_inr || 0)}
                  {c.max_topup_inr ? ` - ₹${Number(c.max_topup_inr)}` : "+"}
                </td>
                <td className="py-2">{c.used_count || 0} / {c.max_uses || 100}</td>
                <td className="py-2">{c.per_user_limit || 1}x</td>
                <td className="py-2">
                  {c.expires_at ? new Date(c.expires_at).toLocaleDateString("en-IN") : "No Expiry"}
                </td>
                <td className="py-2">
                  <span className={c.is_active ? "text-emerald-400" : "text-rose-400"}>
                    {c.is_active ? "Active" : "Paused"}
                  </span>
                </td>
                <td className="py-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleActive(c)}
                    className="rounded border border-amber-500/40 px-2 py-0.5 text-amber-300 hover:bg-amber-500/10"
                  >
                    {c.is_active ? "Pause" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeCoupon(c.code)}
                    className="rounded border border-rose-500/40 px-2 py-0.5 text-rose-300 hover:bg-rose-500/10"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {!coupons.length && (
              <tr>
                <td colSpan={8} className="py-4 text-center text-slate-500">
                  Koi coupon nahi mila.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
