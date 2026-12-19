"use client";

import React, { useEffect, useState } from "react";

export interface CouponRecord {
  id?: string;
  code: string;
  discount_type: "PERCENT" | "FLAT_INR";
  discount_value: number;
  min_topup_inr: number;
  max_uses: number;
  used_count: number;
  per_user_limit: number;
  expires_at: string | null;
  is_active: boolean;
}

export function CouponManagerCard() {
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FLAT_INR">("PERCENT");
  const [discountValue, setDiscountValue] = useState("20");
  const [minTopupInr, setMinTopupInr] = useState("500");
  const [maxUses, setMaxUses] = useState("100");
  const [perUserLimit, setPerUserLimit] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function loadCoupons() {
    const res = await fetch("/api/admin/coupons", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (Array.isArray(data.coupons)) setCoupons(data.coupons);
  }

  useEffect(() => {
    void loadCoupons();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discount_type: discountType,
          discount_value: Number(discountValue || 0),
          min_topup_inr: Number(minTopupInr || 0),
          max_uses: Number(maxUses || 100),
          per_user_limit: Number(perUserLimit || 1),
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
          is_active: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data?.error || "Coupon save nahi hua");
      } else {
        setMsg(`Saved ${data.coupon?.code}`);
        setCode("");
        await loadCoupons();
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id?: string, cCode?: string) {
    const q = id ? `id=${encodeURIComponent(id)}` : `code=${encodeURIComponent(cCode || "")}`;
    await fetch(`/api/admin/coupons?${q}`, { method: "DELETE" });
    await loadCoupons();
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0e1422] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-white">Coupon Manager (% & ₹ Off)</h3>
          <p className="text-xs text-slate-400">Min top-up, max users aur expiry date ke saath DB mein save hota hai.</p>
        </div>
        <button
          type="button"
          onClick={() => void loadCoupons()}
          className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-200 hover:bg-slate-800"
        >
          Refresh
        </button>
      </div>

      <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-6">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="CODE (e.g. SAVE20)"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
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
          value={discountValue}
          onChange={(e) => setDiscountValue(e.target.value)}
          placeholder={discountType === "PERCENT" ? "Off %" : "Off ₹"}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          required
        />
        <input
          type="number"
          value={minTopupInr}
          onChange={(e) => setMinTopupInr(e.target.value)}
          placeholder="Min Amt (₹)"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <input
          type="number"
          value={maxUses}
          onChange={(e) => setMaxUses(e.target.value)}
          placeholder="Max Users"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <input
          type="datetime-local"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <div className="md:col-span-6 flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {loading ? "Saving..." : "Create Coupon"}
          </button>
          <input
            type="number"
            value={perUserLimit}
            onChange={(e) => setPerUserLimit(e.target.value)}
            placeholder="Per User Limit"
            className="w-36 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          {msg && <span className="text-xs text-amber-300">{msg}</span>}
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2">Code</th>
              <th className="py-2">Off</th>
              <th className="py-2">Min Amt</th>
              <th className="py-2">Used / Max</th>
              <th className="py-2">Expiry</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.code} className="border-b border-slate-900">
                <td className="py-2 font-mono font-bold text-white">{c.code}</td>
                <td className="py-2">
                  {c.discount_type === "PERCENT" ? `${c.discount_value}% Off` : `₹${c.discount_value} Off`}
                </td>
                <td className="py-2">₹{Number(c.min_topup_inr || 0).toFixed(0)}</td>
                <td className="py-2">
                  {c.used_count || 0} / {c.max_uses || 100}
                </td>
                <td className="py-2">
                  {c.expires_at ? new Date(c.expires_at).toLocaleDateString("en-IN") : "No Expiry"}
                </td>
                <td className="py-2">
                  <button
                    type="button"
                    onClick={() => void handleDelete(c.id, c.code)}
                    className="rounded border border-rose-500/40 px-2 py-0.5 text-rose-300 hover:bg-rose-500/10"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {!coupons.length && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-slate-500">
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
