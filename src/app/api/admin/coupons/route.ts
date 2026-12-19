import { NextRequest, NextResponse } from "next/server";

function getSbConfig() {
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sbUrl || !sbKey) return null;
  return {
    sbUrl,
    headers: {
      apikey: sbKey,
      Authorization: `Bearer ${sbKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation,resolution=merge-duplicates",
    },
  };
}

export async function GET() {
  const cfg = getSbConfig();
  if (!cfg) {
    return NextResponse.json({ coupons: [], error: "Supabase config missing" }, { status: 500 });
  }

  const res = await fetch(`${cfg.sbUrl}/rest/v1/coupons?select=*&order=created_at.desc`, {
    headers: cfg.headers,
    cache: "no-store",
  });
  const rows = await res.json().catch(() => []);
  if (!res.ok) {
    return NextResponse.json({ coupons: [], error: rows?.message || "Failed to load coupons" }, { status: res.status });
  }
  return NextResponse.json({ coupons: Array.isArray(rows) ? rows : [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const cfg = getSbConfig();
  if (!cfg) {
    return NextResponse.json({ error: "Supabase config missing" }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const code = String(body.code || "").trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: "Coupon code zaroori hai" }, { status: 400 });
  }

  const rawType = String(body.discount_type || body.type || "PERCENT").toUpperCase();
  const discount_type = rawType === "FLAT_INR" || rawType === "RS" || rawType === "INR" ? "FLAT_INR" : "PERCENT";
  const discount_value = Math.max(0, Number(body.discount_value ?? body.value ?? 0));
  const min_topup_inr = Math.max(0, Number(body.min_topup_inr ?? body.minTopupInr ?? 0));
  const max_uses = Math.max(1, Math.floor(Number(body.max_uses ?? body.maxUses ?? 100)));
  const per_user_limit = Math.max(1, Math.floor(Number(body.per_user_limit ?? body.perUserLimit ?? 1)));
  const max_discount_inr =
    body.max_discount_inr === null || body.max_discount_inr === undefined || body.max_discount_inr === ""
      ? null
      : Math.max(0, Number(body.max_discount_inr));
  const expires_at = body.expires_at ? new Date(String(body.expires_at)).toISOString() : null;
  const is_active = body.is_active === undefined ? true : Boolean(body.is_active);

  const payload = {
    code,
    discount_type,
    discount_value,
    max_discount_inr,
    min_topup_inr,
    max_uses,
    per_user_limit,
    expires_at,
    is_active,
    updated_at: new Date().toISOString(),
  };

  const res = await fetch(`${cfg.sbUrl}/rest/v1/coupons?on_conflict=code`, {
    method: "POST",
    headers: cfg.headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    return NextResponse.json({ error: data?.message || "Failed to save coupon" }, { status: res.status });
  }
  const coupon = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ coupon });
}

export async function DELETE(req: NextRequest) {
  const cfg = getSbConfig();
  if (!cfg) {
    return NextResponse.json({ error: "Supabase config missing" }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const code = searchParams.get("code");
  const filter = id
    ? `id=eq.${encodeURIComponent(id)}`
    : code
    ? `code=eq.${encodeURIComponent(code.trim().toUpperCase())}`
    : "";

  if (!filter) {
    return NextResponse.json({ error: "id ya code zaroori hai" }, { status: 400 });
  }

  const res = await fetch(`${cfg.sbUrl}/rest/v1/coupons?${filter}`, {
    method: "DELETE",
    headers: cfg.headers,
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return NextResponse.json({ error: err?.message || "Delete failed" }, { status: res.status });
  }
  return NextResponse.json({ ok: true });
}
