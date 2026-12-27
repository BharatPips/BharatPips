import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  const ct = req.headers.get("content-type") || "";
  let data: Record<string, string> = {};

  if (ct.includes("application/json")) {
    const json = await req.json();
    data = Object.fromEntries(Object.entries(json || {}).map(([k, v]) => [k, String(v ?? "")]));
  } else {
    const form = await req.formData();
    data = Object.fromEntries(form.entries()) as Record<string, string>;
  }

  const salt = (process.env.PAYU_MERCHANT_SALT || "").trim();
  const key = (data.key || process.env.PAYU_MERCHANT_KEY || "").trim();
  const txnid = data.txnid || "";
  const amount = data.amount || "";
  const productinfo = data.productinfo || "";
  const firstname = data.firstname || "";
  const email = data.email || "";
  const udf1 = (data.udf1 || "").trim().toUpperCase();
  const status = (data.status || "").toLowerCase();
  const receivedHash = (data.hash || "").toLowerCase();

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Reverse hash: salt|status|udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
  if (!salt) {
    console.error("[payu-webhook] PAYU_MERCHANT_SALT missing — rejecting webhook");
    return NextResponse.json({ error: "Payment config error" }, { status: 500 });
  }
  if (!receivedHash) {
    return NextResponse.json({ error: "Missing hash" }, { status: 401 });
  }
  {
    const reverseStr = `${salt}|${data.status || ""}|||||${data.udf1 || ""}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`;
    const expectedHash = crypto.createHash("sha512").update(reverseStr).digest("hex");
    if (receivedHash !== expectedHash) {
      return NextResponse.json({ error: "Invalid PayU hash" }, { status: 401 });
    }
  }

  if (status === "success" && txnid && sbUrl && sbKey) {
    const q = await fetch(
      `${sbUrl}/rest/v1/topup_orders?order_id=eq.${encodeURIComponent(txnid)}&select=order_id,user_id,bp_amount,final_amount_inr,status`,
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
          p_user_id: row.user_id || udf1,
          p_bp_delta: Number(row.bp_amount),
          p_paid_inr: Number(row.final_amount_inr || amount || 0),
          p_note: `PayU ${txnid}`,
        }),
      });
    }

    if (!ct.includes("application/json")) {
      return NextResponse.redirect(new URL(`/?tab=wallet&payu=success&txnid=${encodeURIComponent(txnid)}`, req.url), 303);
    }
    return NextResponse.json({ ok: true, txnid, status: "PAID" });
  }

  if ((status === "failure" || status === "failed") && txnid && sbUrl && sbKey) {
    await fetch(`${sbUrl}/rest/v1/topup_orders?order_id=eq.${encodeURIComponent(txnid)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ status: "FAILED" }),
    });
  }

  if (!ct.includes("application/json")) {
    return NextResponse.redirect(new URL(`/?tab=wallet&payu=failed&txnid=${encodeURIComponent(txnid)}`, req.url), 303);
  }
  return NextResponse.json({ ok: true, txnid, status: status || "ignored" });
}

