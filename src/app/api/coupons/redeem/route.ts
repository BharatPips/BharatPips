import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerConfig } from "@/lib/coupons";

export async function POST(req: NextRequest) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return NextResponse.json({ ok: false, error: "Supabase config missing" }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const code = String(body.code || "").trim().toUpperCase();
  const userId = String(body.userId || "").trim().toUpperCase();
  const orderId = String(body.orderId || "").trim();

  if (!code || !userId || !orderId) {
    return NextResponse.json({ ok: false, error: "code, userId, orderId zaroori hain" }, { status: 400 });
  }

  const res = await fetch(`${cfg.url}/rest/v1/rpc/redeem_coupon_atomic`, {
    method: "POST",
    headers: cfg.headers,
    body: JSON.stringify({
      p_code: code,
      p_user_id: userId,
      p_order_id: orderId,
      p_base_inr: Number(body.baseInr || 0),
      p_discount_inr: Number(body.discountInr || 0),
      p_final_inr: Number(body.finalInr || 0),
    }),
    cache: "no-store",
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || data?.ok === false) {
    return NextResponse.json({ ok: false, error: data?.error || "Redeem failed" }, { status: 400 });
  }
  return NextResponse.json(data);
}
