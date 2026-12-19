import { NextRequest, NextResponse } from "next/server";
import { evaluateCoupon, calculateBpQuoteWithCoupon, DbCoupon } from "@/lib/bpQuote";

export async function POST(req: NextRequest) {
  try {
    const { code, bpAmount, userId } = await req.json();
    const cleanCode = String(code || "").trim().toUpperCase();
    const amountBp = Number(bpAmount || 0);

    if (!cleanCode || !Number.isFinite(amountBp) || amountBp <= 0) {
      return NextResponse.json({ valid: false, error: "Valid coupon code aur BP amount daalein" }, { status: 400 });
    }

    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!sbUrl || !sbKey) {
      return NextResponse.json({ valid: false, error: "Supabase config missing" }, { status: 500 });
    }

    const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };
    const res = await fetch(
      `${sbUrl}/rest/v1/coupons?code=eq.${encodeURIComponent(cleanCode)}&limit=1`,
      { headers, cache: "no-store" }
    );
    const rows = await res.json();
    const coupon: DbCoupon | null = Array.isArray(rows) && rows[0] ? rows[0] : null;

    let userRedemptions = 0;
    if (coupon && userId) {
      const rRes = await fetch(
        `${sbUrl}/rest/v1/coupon_redemptions?code=eq.${encodeURIComponent(cleanCode)}&user_id=eq.${encodeURIComponent(String(userId).toUpperCase())}&select=id`,
        { headers, cache: "no-store" }
      );
      const rRows = await rRes.json();
      if (Array.isArray(rRows)) userRedemptions = rRows.length;
    }

    const baseInr = amountBp * 92;
    const check = evaluateCoupon(coupon, baseInr, userRedemptions);
    if (!check.valid) {
      return NextResponse.json({ valid: false, error: check.reason }, { status: 400 });
    }

    const quote = calculateBpQuoteWithCoupon(amountBp, coupon, userRedemptions);
    return NextResponse.json({ valid: true, coupon: { code: coupon!.code, discount_type: coupon!.discount_type, discount_value: coupon!.discount_value, min_topup_inr: coupon!.min_topup_inr }, quote });
  } catch (err: any) {
    return NextResponse.json({ valid: false, error: err?.message || "Coupon validation failed" }, { status: 500 });
  }
}
