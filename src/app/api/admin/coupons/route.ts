import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerConfig } from "@/lib/coupons";

export async function GET() {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return NextResponse.json({ coupons: [], error: "Supabase config missing" }, { status: 500 });
  }

  const res = await fetch(`${cfg.url}/rest/v1/coupons?select=*&order=created_at.desc`, {
    headers: cfg.headers,
    cache: "no-store",
  });
  const data = await res.json().catch(() => []);
  if (!res.ok) {
    return NextResponse.json({ coupons: [], error: data?.message || "Failed to load coupons" }, { status: res.status });
  }
  return NextResponse.json({ coupons: Array.isArray(data) ? data : [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return NextResponse.json({ error: "Supabase config missing" }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const code = String(body.code || "").trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: "Coupon code zaroori hai" }, { status: 400 });
  }

  const rawType = String(body.discount_type || "PERCENT").toUpperCase();
  const discount_type = rawType === "FLAT_INR" ? "FLAT_INR" : "PERCENT";
  const discount_value = Math.max(0, Number(body.discount_value ?? 0));
  const min_topup_inr = Math.max(0, Number(body.min_topup_inr ?? 0));
  const max_topup_inr =
    body.max_topup_inr === null || body.max_topup_inr === undefined || body.max_topup_inr === ""
      ? null
      : Math.max(0, Number(body.max_topup_inr));
  const max_discount_inr =
    body.max_discount_inr === null || body.max_discount_inr === undefined || body.max_discount_inr === ""
      ? null
      : Math.max(0, Number(body.max_discount_inr));
  const max_uses = Math.max(1, Math.floor(Number(body.max_uses ?? 100)));
  const per_user_limit = Math.max(1, Math.floor(Number(body.per_user_limit ?? 1)));
  const starts_at = body.starts_at ? new Date(String(body.starts_at)).toISOString() : null;
  const expires_at = body.expires_at ? new Date(String(body.expires_at)).toISOString() : null;
  const is_active = body.is_active === undefined ? true : Boolean(body.is_active);

  const payload = {
    code,
    discount_type,
    discount_value,
    max_discount_inr,
    min_topup_inr,
    max_topup_inr,
    max_uses,
    per_user_limit,
    starts_at,
    expires_at,
    is_active,
    updated_at: new Date().toISOString(),
  };

  const res = await fetch(`${cfg.url}/rest/v1/coupons?on_conflict=code`, {
    method: "POST",
    headers: { ...cfg.headers, Prefer: "return=representation,resolution=merge-duplicates" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    return NextResponse.json({ error: data?.message || "Coupon save nahi hua" }, { status: res.status });
  }
  const coupon = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ coupon });
}

export async function PATCH(req: NextRequest) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return NextResponse.json({ error: "Supabase config missing" }, { status: 500 });
  }
  const body = await req.json().catch(() => ({}));
  const code = String(body.code || "").trim().toUpperCase();
  if (!code) return NextResponse.json({ error: "code zaroori hai" }, { status: 400 });

  const res = await fetch(`${cfg.url}/rest/v1/coupons?code=eq.${encodeURIComponent(code)}`, {
    method: "PATCH",
    headers: { ...cfg.headers, Prefer: "return=representation" },
    body: JSON.stringify({ is_active: Boolean(body.is_active), updated_at: new Date().toISOString() }),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) return NextResponse.json({ error: data?.message || "Update failed" }, { status: res.status });
  return NextResponse.json({ coupon: Array.isArray(data) ? data[0] : data });
}

export async function DELETE(req: NextRequest) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return NextResponse.json({ error: "Supabase config missing" }, { status: 500 });
  }
  const { searchParams } = new URL(req.url);
  const code = String(searchParams.get("code") || "").trim().toUpperCase();
  if (!code) return NextResponse.json({ error: "code zaroori hai" }, { status: 400 });

  const res = await fetch(`${cfg.url}/rest/v1/coupons?code=eq.${encodeURIComponent(code)}`, {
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
