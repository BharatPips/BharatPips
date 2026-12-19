import { NextRequest, NextResponse } from "next/server";

const CHARGE_RATE = 0.04;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const code = String(body.code || "").trim().toUpperCase();
    const bpAmount = Number(body.bpAmount ?? 50);
    const userId = String(body.userId || "").trim().toUpperCase();

    if (!code || !Number.isFinite(bpAmount) || bpAmount <= 0) {
      return NextResponse.json(
        { valid: false, error: "Valid coupon code aur BP amount daalein" },
        { status: 400 }
      );
    }

    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!sbUrl || !sbKey) {
      return NextResponse.json({ valid: false, error: "Supabase config missing" }, { status: 500 });
    }

    const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };
    const res = await fetch(
      `${sbUrl}/rest/v1/coupons?code=eq.${encodeURIComponent(code)}&limit=1`,
      { headers, cache: "no-store" }
    );
    const rows = await res.json().catch(() => []);
    const coupon = Array.isArray(rows) && rows[0] ? rows[0] : null;

    if (!coupon) {
      return NextResponse.json({ valid: false, error: "Coupon nahi mila" }, { status: 404 });
    }
    if (coupon.is_active === false) {
      return NextResponse.json({ valid: false, error: "Coupon inactive hai" }, { status: 400 });
    }
    if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ valid: false, error: "Coupon expire ho chuka hai" }, { status: 400 });
    }

    const usedCount = Number(coupon.used_count || 0);
    const maxUses = Number(coupon.max_uses || 100);
    if (usedCount >= maxUses) {
      return NextResponse.json({ valid: false, error: "Coupon usage limit full ho gayi hai" }, { status: 400 });
    }

    // 1 BP = Rs. 1
    const baseInr = Number(bpAmount.toFixed(2));
    const minTopupInr = Number(coupon.min_topup_inr || 0);
    if (baseInr < minTopupInr) {
      return NextResponse.json(
        { valid: false, error: `Is coupon ke liye kam se kam Rs. ${minTopupInr.toFixed(0)} top-up chahiye` },
        { status: 400 }
      );
    }

    if (userId) {
      const perUserLimit = Number(coupon.per_user_limit || 1);
      const rRes = await fetch(
        `${sbUrl}/rest/v1/coupon_redemptions?code=eq.${encodeURIComponent(code)}&user_id=eq.${encodeURIComponent(userId)}&select=id`,
        { headers, cache: "no-store" }
      );
      const rRows = await rRes.json().catch(() => []);
      if (Array.isArray(rRows) && rRows.length >= perUserLimit) {
        return NextResponse.json({ valid: false, error: "Aap is coupon ka limit use kar chuke hain" }, { status: 400 });
      }
    }

    const val = Number(coupon.discount_value || 0);
    let discountInr =
      coupon.discount_type === "PERCENT"
        ? Number(((baseInr * val) / 100).toFixed(2))
        : Number(val.toFixed(2));

    if (coupon.max_discount_inr !== null && coupon.max_discount_inr !== undefined) {
      discountInr = Math.min(discountInr, Number(coupon.max_discount_inr));
    }
    discountInr = Math.max(0, Math.min(baseInr, discountInr));

    const discountedBaseInr = Math.max(0, Number((baseInr - discountInr).toFixed(2)));
    const chargesInr = Number((discountedBaseInr * CHARGE_RATE).toFixed(2));
    const finalTotalInr = Number((discountedBaseInr + chargesInr).toFixed(2));

    return NextResponse.json({
      valid: true,
      coupon: {
        code: coupon.code,
        discount_type: coupon.discount_type,
        discount_value: val,
        min_topup_inr: minTopupInr,
        max_uses: maxUses,
        used_count: usedCount,
        expires_at: coupon.expires_at,
      },
      quote: {
        baseInr,
        discountInr,
        discountedBaseInr,
        chargesInr,
        finalTotalInr,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ valid: false, error: err?.message || "Validation failed" }, { status: 500 });
  }
}
