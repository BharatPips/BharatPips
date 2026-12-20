import { NextRequest, NextResponse } from "next/server";
import { computeTopupQuote, CouponRow, getSupabaseServerConfig } from "@/lib/coupons";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const code = String(body.code || "").trim().toUpperCase();
    const bpAmount = Number(body.bpAmount ?? 50);
    const userId = String(body.userId || "").trim().toUpperCase();

    if (!code || !Number.isFinite(bpAmount) || bpAmount <= 0) {
      return NextResponse.json({ valid: false, error: "Valid coupon code aur BP amount daalein" }, { status: 400 });
    }

    const cfg = getSupabaseServerConfig();
    if (!cfg) {
      return NextResponse.json({ valid: false, error: "Supabase config missing" }, { status: 500 });
    }

    const res = await fetch(`${cfg.url}/rest/v1/coupons?code=eq.${encodeURIComponent(code)}&limit=1`, {
      headers: cfg.headers,
      cache: "no-store",
    });
    const rows = await res.json().catch(() => []);
    const coupon: CouponRow | null = Array.isArray(rows) && rows[0] ? rows[0] : null;

    if (!coupon) return NextResponse.json({ valid: false, error: "Coupon nahi mila" }, { status: 404 });
    if (!coupon.is_active) return NextResponse.json({ valid: false, error: "Coupon inactive hai" }, { status: 400 });
    if (coupon.starts_at && new Date(coupon.starts_at).getTime() > Date.now()) {
      return NextResponse.json({ valid: false, error: "Coupon abhi active nahi hua" }, { status: 400 });
    }
    if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ valid: false, error: "Coupon expire ho chuka hai" }, { status: 400 });
    }

    const usedCount = Number(coupon.used_count || 0);
    const maxUses = Number(coupon.max_uses || 100);
    if (usedCount >= maxUses) {
      return NextResponse.json({ valid: false, error: "Coupon usage limit full ho gayi" }, { status: 400 });
    }

    const quote = computeTopupQuote(bpAmount, coupon);
    const minTopup = Number(coupon.min_topup_inr || 0);
    if (quote.baseInr < minTopup) {
      return NextResponse.json(
        { valid: false, error: `Kam se kam Rs. ${minTopup.toFixed(0)} top-up chahiye` },
        { status: 400 }
      );
    }
    if (coupon.max_topup_inr !== null && quote.baseInr > Number(coupon.max_topup_inr)) {
      return NextResponse.json(
        { valid: false, error: `Max Rs. ${Number(coupon.max_topup_inr).toFixed(0)} top-up tak valid hai` },
        { status: 400 }
      );
    }

    if (userId) {
      const rRes = await fetch(
        `${cfg.url}/rest/v1/coupon_redemptions?code=eq.${encodeURIComponent(code)}&user_id=eq.${encodeURIComponent(userId)}&select=id`,
        { headers: cfg.headers, cache: "no-store" }
      );
      const rRows = await rRes.json().catch(() => []);
      if (Array.isArray(rRows) && rRows.length >= Number(coupon.per_user_limit || 1)) {
        return NextResponse.json({ valid: false, error: "Aap is coupon ka limit use kar chuke hain" }, { status: 400 });
      }
    }

    return NextResponse.json({
      valid: true,
      coupon: {
        code: coupon.code,
        discount_type: coupon.discount_type,
        discount_value: coupon.discount_value,
        min_topup_inr: coupon.min_topup_inr,
        max_topup_inr: coupon.max_topup_inr,
        max_uses: coupon.max_uses,
        used_count: coupon.used_count,
        per_user_limit: coupon.per_user_limit,
        expires_at: coupon.expires_at,
      },
      quote,
    });
  } catch (err: any) {
    return NextResponse.json({ valid: false, error: err?.message || "Validation failed" }, { status: 500 });
  }
}
