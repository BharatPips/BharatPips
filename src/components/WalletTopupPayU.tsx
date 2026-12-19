"use client";

import React, { useEffect, useMemo, useState } from "react";
import { calculateBpQuote } from "@/lib/bpQuote";

interface LedgerRow {
  id: number;
  order_id: string;
  bp_delta: number;
  paid_inr: number;
  entry_type: string;
  note: string | null;
  created_at: string;
}

interface OrderRow {
  order_id: string;
  bp_amount: number;
  final_amount_inr: number;
  discount_inr: number;
  charges_4pct_inr: number;
  status: string;
  created_at: string;
}

export function WalletTopupPayU({
  userId,
  email,
  phone,
  firstname,
}: {
  userId: string;
  email?: string;
  phone?: string;
  firstname?: string;
}) {
  const [couponMsg, setCouponMsg] = useState<string>("");
const [couponBusy, setCouponBusy] = useState<boolean>(false);
const [serverQuote, setServerQuote] = useState<any>(null);
const [bpInput, setBpInput] = useState<string>("50");
  const [couponInput, setCouponInput] = useState<string>("");
  const [appliedCoupon, setAppliedCoupon] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>("");
  const [bpBalance, setBpBalance] = useState<number>(0);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);

  const quote = useMemo(() => calculateBpQuote(Number(bpInput), appliedCoupon), [bpInput, appliedCoupon]);

  async function loadHistory() {
    if (!userId) return;
    try {
      const res = await fetch(`/api/payments/payu/history?userId=${encodeURIComponent(userId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setBpBalance(Number(data.bpBalance || 0));
      setLedger(Array.isArray(data.ledger) ? data.ledger : []);
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {}
  }

    useEffect(() => {
    try {
      const saved = window.localStorage.getItem('bp_applied_coupon_v1');
      if (saved) {
        setCouponMsg(saved);
        void handleApplyServerCoupon();
      }
    } catch {}
  }, []);
useEffect(() => {
    loadHistory();
  }, [userId]);

  async function handleProceed() {
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/payments/payu/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bpAmount: quote.bpAmount,
          couponCode: appliedCoupon,
          userId,
          email,
          phone,
          firstname,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.actionUrl || !data?.fields) {
        setError(data?.error || "PayU order create nahi ho paya");
        setSubmitting(false);
        return;
      }

      // Auto-submit form to PayU checkout with exact server-calculated amount
      const form = document.createElement("form");
      form.method = "POST";
      form.action = data.actionUrl;
      Object.entries(data.fields as Record<string, string>).forEach(([k, v]) => {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = String(v);
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    } catch {
      setError("Network error");
      setSubmitting(false);
    }
  }

  async function handleApplyServerCoupon() {
    const code = String(couponMsg || "").trim().toUpperCase();
    if (!code) { setCouponMsg("Coupon code daalein"); return; }
    setCouponBusy(true);
    setCouponMsg("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, bpAmount: Number(bpInput || 50) }),
      });
      const data = await res.json();
      if (!res.ok || !data?.valid) {
        setServerQuote(null);
        setCouponMsg(data?.error || "Coupon apply nahi hua");
      } else {
        setServerQuote(data.quote); try { window.localStorage.setItem('bp_applied_coupon_v1', String(data.coupon?.code || couponMsg || '').toUpperCase()); } catch {}
        setCouponMsg(`Applied ${data.coupon.code} (-Rs. ${Number(data.quote.discountInr || 0).toFixed(2)})`);
      }
    } catch (e: any) {
      setCouponMsg(e?.message || "Network error");
    } finally {
      setCouponBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#242d40] bg-[#0e1422] p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="number"
            min={1}
            value={bpInput}
            onChange={(e) => setBpInput(e.target.value)}
            placeholder="BP Amount"
            className="sm:col-span-4 rounded-xl border border-[#242d40] bg-[#0a0f1a] px-3 py-2 text-xs text-white font-mono"
          />
          <input
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value)}
            placeholder="COUPON CODE (BP50 / SAVE10 / WELCOME100)"
            className="sm:col-span-4 rounded-xl border border-[#242d40] bg-[#0a0f1a] px-3 py-2 text-xs text-white uppercase"
          />
          <button
            type="button"
            onClick={() => setAppliedCoupon(couponInput.trim().toUpperCase())}
            className="sm:col-span-2 rounded-xl border border-slate-600 bg-[#141c2e] px-3 py-2 text-xs font-semibold text-white"
          >
            Apply Coupon
          </button>
          <button
            type="button"
            onClick={() => {
              setCouponInput("");
              setAppliedCoupon("");
            }}
            className="sm:col-span-2 rounded-xl border border-[#242d40] bg-[#0b101b] px-3 py-2 text-xs text-slate-300"
          >
            Remove
          </button>
        </div>

        <div className="rounded-xl border border-[#1f293d] bg-[#0a0f1a] p-4 text-xs space-y-2">
          <div className="flex justify-between text-slate-400">
            <span>Exchange Rate</span>
            <span className="font-mono text-white">1$ = Rs. {quote.rateInr.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>BP Value (1 BP = $1)</span>
            <span className="font-mono text-white">{quote.bpAmount} BP (${quote.bpAmount}.00)</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Base INR Amount</span>
            <span className="font-mono text-white">Rs. {quote.baseInr.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Coupon Discount / Bonus {quote.couponCode ? `(${quote.couponCode})` : ""}</span>
            <span className="font-mono text-sky-400">Rs. {quote.discountInr.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Other Charge (4%)</span>
            <span className="font-mono text-amber-300">Rs. {quote.charges4PctInr.toFixed(2)}</span>
          </div>
          <div className="border-t border-[#1f293d] pt-2 flex justify-between text-sm font-bold text-white">
            <span>Total Payable</span>
            <span className="font-mono">Rs. {quote.finalTotalInr.toFixed(2)}</span>
          </div>
{couponMsg && <p className="mt-2 text-xs text-amber-300">{couponMsg}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-300">
              PAYU READY
            </span>
            <span className="text-[11px] text-slate-400 font-mono">DB Balance: {bpBalance} BP</span>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleProceed}
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            {submitting ? "Redirecting to PayU..." : "Proceed to Payment"}
          </button>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}
      </div>

      <div className="rounded-2xl border border-[#242d40] bg-[#0e1422] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">BP Credit Activity</h3>
          <span className="rounded-full border border-[#242d40] px-2.5 py-0.5 text-[11px] font-mono text-slate-300">
            1 BP = $1
          </span>
        </div>

        {ledger.length === 0 && orders.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">No BP credit transactions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase text-slate-400 border-b border-[#1f293d]">
                <tr>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Credited BP</th>
                  <th className="py-2 pr-3">Paid (INR)</th>
                  <th className="py-2">Ref / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172032]">
                {ledger.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 font-mono text-slate-400">
                      {new Date(row.created_at).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2 pr-3 text-emerald-300">{row.entry_type}</td>
                    <td className="py-2 pr-3 font-mono text-white">+{row.bp_delta} BP</td>
                    <td className="py-2 pr-3 font-mono text-slate-200">Rs. {Number(row.paid_inr).toFixed(2)}</td>
                    <td className="py-2 font-mono text-slate-400">{row.order_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
