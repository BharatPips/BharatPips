import { NextRequest, NextResponse } from "next/server";

function sbHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return {
    "Content-Type": "application/json",
    apikey: key,
    Authorization: `Bearer ${key}`,
  };
}

export async function GET() {
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!sbUrl || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Supabase env missing" }, { status: 500 });
  }
  const res = await fetch(`${sbUrl}/rest/v1/coupons?order=created_at.desc`, {
    headers: sbHeaders(),
    cache: "no-store",
  });
  const rows = await res.json();
  return NextResponse.json({ coupons: Array.isArray(rows) ? rows : [] });
}

export async function POST(req: NextRequest) {
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!sbUrl || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Supabase env missing" }, { status: 500 });
  }

  const body = await req.json();
  const code = String(body.code || "").trim().toUpperCase();
  const discountType = body.discount_type === "PERCENT" ? "PERCENT" : "FLAT_INR";
  const discountValue = Number(body.discount_value);
  const minTopupInr = Math.max(0, Number(body.min_topup_inr || 0));
  const maxUses = Math.max(1, Math.round(Number(body.max_uses || 1)));
  const perUserLimit = Math.max(1, Math.round(Number(body.per_user_limit || 1)));
  const expiresAt = body.expires_at ? new Date(body.expires_at).toISOString() : null;
  const isActive = body.is_active !== false;

  if (!code || !Number.isFinite(discountValue) || discountValue <= 0) {
    return NextResponse.json({ error: "Valid code aur discount_value zaroori hai" }, { status: 400 });
  }
  if (discountType === "PERCENT" && discountValue > 90) {
    return NextResponse.json({ error: "% discount 90 se zyada nahi ho sakta" }, { status: 400 });
  }

  const res = await fetch(`${sbUrl}/rest/v1/coupons`, {
    method: "POST",
    headers: { ...sbHeaders(), Prefer: "return=representation" },
    body: JSON.stringify({
      code,
      discount_type: discountType,
      discount_value: discountValue,
      max_discount_inr: body.max_discount_inr ? Number(body.max_discount_inr) : null,
      min_topup_inr: minTopupInr,
      max_uses: maxUses,
      per_user_limit: perUserLimit,
      expires_at: expiresAt,
      is_active: isActive,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    return NextResponse.json({ error: data?.message || "Coupon create nahi hua" }, { status: res.status });
  }
  return NextResponse.json({ coupon: Array.isArray(data) ? data[0] : data }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!sbUrl || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Supabase env missing" }, { status: 500 });
  }

  const { id, is_active } = await req.json();
  if (!id || typeof is_active !== "boolean") {
    return NextResponse.json({ error: "id aur boolean is_active zaroori hai" }, { status: 400 });
  }

  const res = await fetch(`${sbUrl}/rest/v1/coupons?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { ...sbHeaders(), Prefer: "return=representation" },
    body: JSON.stringify({ is_active, updated_at: new Date().toISOString() }),
  });

  const data = await res.json();
  if (!res.ok) {
    return NextResponse.json({ error: data?.message || "Update failed" }, { status: res.status });
  }
  return NextResponse.json({ coupon: Array.isArray(data) ? data[0] : data });
}
