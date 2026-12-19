export const BP_RATE_INR = 92; // 1 BP = $1 equivalent display rate
export const SURCHARGE_RATE = 0.04; // 4% other charges

export interface BpQuote {
  bpAmount: number;
  rateInr: number;
  baseInr: number;
  couponCode: string;
  discountInr: number;
  afterDiscountInr: number;
  charges4PctInr: number;
  finalTotalInr: number;
  validCoupon: boolean;
}

export function calculateBpQuote(bpRaw: number, couponRaw?: string): BpQuote {
  const bpAmount = Math.max(1, Math.min(100000, Math.round(Number(bpRaw) || 0)));
  const baseInr = Math.round(bpAmount * BP_RATE_INR);
  const code = String(couponRaw || "").trim().toUpperCase();

  let discountInr = 0;
  let validCoupon = false;

  if (code === "BP50") {
    discountInr = 50;
    validCoupon = true;
  } else if (code === "SAVE10") {
    discountInr = Math.round(baseInr * 0.1);
    validCoupon = true;
  } else if (code === "WELCOME100") {
    discountInr = 100;
    validCoupon = true;
  }

  discountInr = Math.min(discountInr, Math.max(0, baseInr - 100));
  const afterDiscountInr = Math.max(100, baseInr - discountInr);
  const charges4PctInr = Math.round(afterDiscountInr * SURCHARGE_RATE);
  const finalTotalInr = afterDiscountInr + charges4PctInr;

  return {
    bpAmount,
    rateInr: BP_RATE_INR,
    baseInr,
    couponCode: validCoupon ? code : "",
    discountInr,
    afterDiscountInr,
    charges4PctInr,
    finalTotalInr,
    validCoupon,
  };
}
