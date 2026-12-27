import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const ts = req.headers.get("x-webhook-timestamp") || "";
  const sig = req.headers.get("x-webhook-signature") || "";
  const secret = process.env.CASHFREE_WEBHOOK_SECRET || "";

  if (!secret) {
    console.error("[cashfree-webhook] CASHFREE_WEBHOOK_SECRET missing — rejecting");
    return NextResponse.json({ error: "Payment config error" }, { status: 500 });
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(ts + rawBody)
    .digest("base64");

  if (!sig || sig !== expected) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const orderId = event?.data?.order?.order_id;
  const paymentStatusRaw = event?.data?.payment?.payment_status;
  const paymentStatus = String(paymentStatusRaw || "").toUpperCase();
  const paidAmount = Number(event?.data?.payment?.payment_amount || 0);

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sbUrl || !sbKey) {
    return NextResponse.json({ error: "Supabase env missing" }, { status: 500 });
  }

  const isPaid = paymentStatus === "SUCCESS" || paymentStatus === "PAID";

  if (isPaid && orderId) {
    try {
      const q = await fetch(
        `${sbUrl}/rest/v1/topup_orders?order_id=eq.${encodeURIComponent(orderId)}&select=order_id,user_id,bp_amount,final_amount_inr,status`,
        { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } }
      );
      const rows = await q.json();
      const row = Array.isArray(rows) ? rows[0] : null;

      if (row && row.status !== "PAID") {
        await fetch(`${sbUrl}/rest/v1/rpc/credit_bp_from_payu`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: sbKey,
            Authorization: `Bearer ${sbKey}`,
          },
          body: JSON.stringify({
            p_order_id: row.order_id,
            p_user_id: row.user_id,
            p_bp_delta: Number(row.bp_amount),
            p_paid_inr: Number(row.final_amount_inr || paidAmount || 0),
            p_note: `CashFree ${orderId}`,
          }),
        });
      }
    } catch (e) {
      console.error("[cashfree-webhook] credit error:", e);
      return NextResponse.json({ error: "Credit failed" }, { status: 500 });
    }
  } else if ((paymentStatus === "FAILED" || paymentStatus === "FAILURE" || paymentStatus === "EXPIRED") && orderId) {
    try {
      await fetch(`${sbUrl}/rest/v1/topup_orders?order_id=eq.${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify({ status: "FAILED" }),
      });
    } catch {}
  }

  return NextResponse.json({ ok: true });
}
