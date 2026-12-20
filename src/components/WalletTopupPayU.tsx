"use client";

import React, { useEffect, useMemo, useState } from "react";

interface QuoteData {
  baseInr: number;
  discountInr: number;
  discountedBaseInr: number;
  chargesInr: number;
  finalTotalInr: number;
}

export default function WalletTopupPayU(props: {
  userId?: string;
  bpId?: string;
  dbBalance?: number;
  onPaymentStart?: (payload: { bpAmount: number; couponCode: string; finalTotalInr: number }) => void;
  [key: string]: any;
}) {
  const { userId, bpId, dbBalance = 0, onPaymentStart } = props;
  const effectiveUserId = String(userId || bpId || "").trim().toUpperCase();

  const [bpAmount, setBpAmount] = useState<string>("50");
  const [couponCode, setCouponCode] = useState<string>("");
  const [couponMsg, setCouponMsg] = useState<string>("");
  const [couponBusy, setCouponBusy] = useState<boolean>(false);
const [payBusy, setPayBusy] = useState<boolean>(false);
const [payMsg, setPayMsg] = useState<string>("");
  const [appliedCode, setAppliedCode] = useState<string>("");
  const [serverQuote, setServerQuote] = useState<QuoteData | null>(null);

  const numericBp = useMemo(() => {
    const n = Number(bpAmount);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [bpAmount]);

  const fallbackQuote = useMemo<QuoteData>(() => {
    const baseInr = Number(numericBp.toFixed(2));
    const chargesInr = Number((baseInr * 0.04).toFixed(2));
    return {
      baseInr,
      discountInr: 0,
      discountedBaseInr: baseInr,
      chargesInr,
      finalTotalInr: Number((baseInr + chargesInr).toFixed(2)),
    };
  }, [numericBp]);

  const quote = serverQuote || fallbackQuote;

  async function validateCoupon(rawCode: string, amountBp: number, persist = true) {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code) {
      setCouponMsg("Coupon code daalein");
      return;
    }
    if (!Number.isFinite(amountBp) || amountBp <= 0) {
      setCouponMsg("Valid BP amount daalein");
      return;
    }

    setCouponBusy(true);
    setCouponMsg("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          bpAmount: amountBp,
          userId: effectiveUserId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.valid || !data?.quote) {
        setServerQuote(null);
        setAppliedCode("");
        setCouponMsg(data?.error || "Coupon apply nahi hua");
        if (persist) {
          try {
            window.localStorage.removeItem("bp_applied_coupon_v1");
          } catch {}
        }
        return;
      }

      const finalCode = String(data.coupon?.code || code).toUpperCase();
      setAppliedCode(finalCode);
      setCouponCode(finalCode);
      setServerQuote(data.quote);
      setCouponMsg(
        `Applied ${finalCode} (-Rs. ${Number(data.quote.discountInr || 0).toFixed(2)})`
      );
      if (persist) {
        try {
          window.localStorage.setItem("bp_applied_coupon_v1", finalCode);
        } catch {}
      }
    } catch (e: any) {
      setCouponMsg(e?.message || "Network error");
    } finally {
      setCouponBusy(false);
    }
  }

  // Restore & re-validate from DB on refresh
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("bp_applied_coupon_v1")?.trim().toUpperCase();
      if (saved) {
        setCouponCode(saved);
        void validateCoupon(saved, numericBp || 50, false);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleRemoveCoupon() {
    setAppliedCode("");
    setCouponCode("");
    setServerQuote(null);
    setCouponMsg("");
    try {
      window.localStorage.removeItem("bp_applied_coupon_v1");
    } catch {}
  }

  async function handleProceed() {
    if (numericBp <= 0) { setPayMsg("Valid BP amount daalein"); return; }
    setPayBusy(true);
    setPayMsg("");
    try {
      onPaymentStart?.({
        bpAmount: numericBp,
        couponCode: appliedCode,
        finalTotalInr: quote.finalTotalInr,
      });
      const res = await fetch("/api/payments/payu/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bpAmount: numericBp,
          amountInr: quote.finalTotalInr,
          baseInr: quote.baseInr,
          discountInr: quote.discountInr,
          couponCode: appliedCode || undefined,
          userId: effectiveUserId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPayMsg(data?.error || "PayU order create nahi hua");
        return;
      }
      const paymentUrl = data?.paymentUrl || data?.checkoutUrl || data?.payuUrl || data?.url || data?.data?.paymentUrl || data?.order?.paymentUrl;
const actionUrl = data?.actionUrl || data?.action || data?.form?.action || data?.payload?.action || "";
const fields = data?.fields || data?.params || data?.form?.params || data?.payload?.params || null;
if (paymentUrl) { window.location.href = String(paymentUrl); return; }
if (actionUrl && fields && typeof fields === "object") {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = String(actionUrl);
  for (const [k, v] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = k;
    input.value = String(v ?? "");
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
  return;
}
setPayMsg(data?.message || "Order created; PayU actionUrl/fields missing hai");
    } catch (e: any) {
      setPayMsg(e?.message || "Payment start failed");
    } finally {
      setPayBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <input
            type="number"
            min={1}
            value={bpAmount}
            onChange={(e) => {
              setBpAmount(e.target.value);
              setServerQuote(null);
            }}
            placeholder="BP Amount (1 BP = ₹1)"
            className="rounded-xl border border-[#2b354b] bg-[#0b101b] px-3 py-2 text-sm font-mono text-white"
          />
          <input
            type="text"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="Coupon Code"
            className="rounded-xl border border-[#2b354b] bg-[#0b101b] px-3 py-2 text-sm font-mono uppercase text-white"
          />
          <button
            type="button"
            disabled={couponBusy}
            onClick={() => void validateCoupon(couponCode, numericBp, true)}
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {couponBusy ? "Checking..." : "Apply Coupon"}
          </button>
          <button
            type="button"
            onClick={handleRemoveCoupon}
            className="rounded-xl border border-[#2b354b] bg-[#0b101b] px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
          >
            Remove
          </button>
        </div>

        <div className="rounded-xl border border-[#1f293d] bg-[#0c111d] p-4 space-y-2 text-xs font-mono">
          <div className="flex items-center justify-between text-slate-400">
            <span>Conversion Rate</span>
            <span className="text-slate-100">1 BP = Rs. 1.00</span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>BP Value</span>
            <span className="text-slate-100">{numericBp.toFixed(0)} BP</span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Base INR Amount</span>
            <span className="text-slate-100">Rs. {quote.baseInr.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Coupon Discount / Bonus</span>
            <span className="text-sky-400">- Rs. {quote.discountInr.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Other Charge (4%)</span>
            <span className="text-amber-300">Rs. {quote.chargesInr.toFixed(2)}</span>
          </div>
          <div className="border-t border-[#1f293d] pt-2 flex items-center justify-between text-sm font-bold text-white">
            <span>Total Payable</span>
            <span>Rs. {quote.finalTotalInr.toFixed(2)}</span>
          </div>
        </div>

        {(couponMsg || payMsg) && (
  <p className="text-xs text-amber-300">{payMsg || couponMsg}</p>
)}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 font-bold">
              PAYU READY
            </span>
            <span>DB Balance: {Number(dbBalance || 0)} BP</span>
          </div>
          <button
  type="button"
  disabled={payBusy || couponBusy}
  onClick={() => void handleProceed()}
  className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
>
  {payBusy ? "Opening PayU..." : "Proceed to Payment"}
</button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#242d40] bg-[#111622] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">BP Credit Activity</h3>
          <span className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-mono text-slate-300">
            1 BP = ₹1
          </span>
        </div>
        <p className="text-xs text-slate-400">No BP credit transactions yet.</p>
      </div>
    </div>
  );
}

export { WalletTopupPayU };
