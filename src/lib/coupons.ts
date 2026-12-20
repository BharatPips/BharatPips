export const BP_TO_INR_RATE = 1; // 1 BP = Rs. 1
export const TOPUP_CHARGE_RATE = 0.04; // 4%

export interface CouponRow {
  id?: string;
  code: string;
  discount_type: "PERCENT" | "FLAT_INR";
  discount_value: number;
  max_discount_inr: number | null;
  min_topup_inr: number;
  max_topup_inr: number | null;
  max_uses: number;
  used_count: number;
  per_user_limit: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CouponQuote {
  bpAmount: number;
  baseInr: number;
  discountInr: number;
  discountedBaseInr: number;
  chargesInr: number;
  finalTotalInr: number;
}

export function getSupabaseServerConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) return null;
  return {
    url,
    key,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
  };
}

export function computeTopupQuote(bpAmount: number, coupon?: CouponRow | null): CouponQuote {
  const safeBp = Math.max(0, Number(bpAmount) || 0);
  const baseInr = Number((safeBp * BP_TO_INR_RATE).toFixed(2));

  let discountInr = 0;
  if (coupon) {
    const val = Math.max(0, Number(coupon.discount_value || 0));
    discountInr =
      coupon.discount_type === "PERCENT"
        ? Number(((baseInr * val) / 100).toFixed(2))
        : Number(val.toFixed(2));

    if (coupon.max_discount_inr !== null && coupon.max_discount_inr !== undefined) {
      discountInr = Math.min(discountInr, Math.max(0, Number(coupon.max_discount_inr)));
    }
    discountInr = Math.max(0, Math.min(baseInr, discountInr));
  }

  const discountedBaseInr = Math.max(0, Number((baseInr - discountInr).toFixed(2)));
  const chargesInr = Number((discountedBaseInr * TOPUP_CHARGE_RATE).toFixed(2));
  const finalTotalInr = Number((discountedBaseInr + chargesInr).toFixed(2));

  return { bpAmount: safeBp, baseInr, discountInr, discountedBaseInr, chargesInr, finalTotalInr };
}
