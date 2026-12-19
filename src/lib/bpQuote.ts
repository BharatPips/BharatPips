export const BP_RATE_INR = 92;
export const SURCHARGE_RATE = 0.04;

export interface DbCoupon {
  id: string;
  code: string;
  discount_type: "FLAT_INR" | "PERCENT";
  discount_value: number;
  max_discount_inr?: number | null;
  min_topup_inr: number;
  max_uses: number;
  used_count: number;
  per_user_limit: number;
  expires_at?: string | null;
  is_active: boolean;
}

export function evaluateCoupon(coupon: DbCoupon | null, baseInr: number, userRedemptions = 0) {
  if (!coupon) {
    return { valid: false, reason: "Coupon nahi mila", discountInr: 0 };
  }
  if (!coupon.is_active) {
    return { valid: false, reason: "Coupon abhi OFF/inactive hai", discountInr: 0 };
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
    return { valid: false, reason: "Coupon expire ho chuka hai", discountInr: 0 };
  }
  if (coupon.used_count >= coupon.max_uses) {
    return { valid: false, reason: "Coupon usage limit khatam ho gayi", discountInr: 0 };
  }
  if (userRedemptions >= coupon.per_user_limit) {
    return { valid: false, reason: "Aap is coupon ka limit use kar chuke hain", discountInr: 0 };
  }
  if (baseInr < Number(coupon.min_topup_inr || 0)) {
    return {
      valid: false,
      reason: `Kam se kam Rs. ${Number(coupon.min_topup_inr).toFixed(0)} ka topup zaroori hai`,
      discountInr: 0,
    };
  }

  let discountInr = 0;
  if (coupon.discount_type === "FLAT_INR") {
    discountInr = Number(coupon.discount_value);
  } else {
    discountInr = (baseInr * Number(coupon.discount_value)) / 100;
    if (coupon.max_discount_inr != null) {
      discountInr = Math.min(discountInr, Number(coupon.max_discount_inr));
    }
  }

  discountInr = Math.max(0, Math.min(discountInr, Math.max(0, baseInr - 1)));
  return { valid: true, reason: "", discountInr: Math.round(discountInr * 100) / 100 };
}

export function calculateBpQuoteWithCoupon(bpRaw: number, coupon: DbCoupon | null, userRedemptions = 0) {
  const bpAmount = Math.max(1, Math.min(100000, Math.round(Number(bpRaw) || 0)));
  const baseInr = Math.round(bpAmount * BP_RATE_INR * 100) / 100;
  const evalRes = coupon ? evaluateCoupon(coupon, baseInr, userRedemptions) : { valid: false, reason: "", discountInr: 0 };

  const discountInr = evalRes.valid ? evalRes.discountInr : 0;
  const afterDiscountInr = Math.max(1, Math.round((baseInr - discountInr) * 100) / 100);
  const charges4PctInr = Math.round(afterDiscountInr * SURCHARGE_RATE * 100) / 100;
  const finalTotalInr = Math.round((afterDiscountInr + charges4PctInr) * 100) / 100;

  return {
    bpAmount,
    rateInr: BP_RATE_INR,
    baseInr,
    couponCode: evalRes.valid && coupon ? coupon.code : "",
    couponId: evalRes.valid && coupon ? coupon.id : null,
    couponError: coupon && !evalRes.valid ? evalRes.reason : "",
    discountInr,
    afterDiscountInr,
    charges4PctInr,
    finalTotalInr,
  };
}

export function calculateBpQuote(bpRaw: number, couponRaw?: string) {
  const code = String(couponRaw || "").trim().toUpperCase();
  let fallbackCoupon: DbCoupon | null = null;
  if (code === "BP50") {
    fallbackCoupon = {
      id: "local-bp50",
      code: "BP50",
      discount_type: "FLAT_INR",
      discount_value: 50,
      min_topup_inr: 0,
      max_uses: 999999,
      used_count: 0,
      per_user_limit: 999999,
      is_active: true,
    };
  } else if (code === "SAVE10") {
    fallbackCoupon = {
      id: "local-save10",
      code: "SAVE10",
      discount_type: "PERCENT",
      discount_value: 10,
      min_topup_inr: 0,
      max_uses: 999999,
      used_count: 0,
      per_user_limit: 999999,
      is_active: true,
    };
  } else if (code === "WELCOME100") {
    fallbackCoupon = {
      id: "local-welcome100",
      code: "WELCOME100",
      discount_type: "FLAT_INR",
      discount_value: 100,
      min_topup_inr: 0,
      max_uses: 999999,
      used_count: 0,
      per_user_limit: 999999,
      is_active: true,
    };
  }
  const q = calculateBpQuoteWithCoupon(bpRaw, fallbackCoupon, 0);
  return {
    ...q,
    validCoupon: Boolean(q.couponCode),
    finalTotalInr: q.finalTotalInr,
  };
}
