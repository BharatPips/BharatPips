import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { calculateBpQuote } from "@/lib/bpQuote";

export async function POST(req: NextRequest) {
  try {
    const { bpAmount, couponCode, userId, email, phone, firstname } = await req.json();
    if (!userId || !bpAmount) {
      return NextResponse.json({ error: "userId and bpAmount required" }, { status: 400 });
    }

    const clientId = process.env.CASHFREE_CLIENT_ID;
    const clientSecret = process.env.CASHFREE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return NextResponse.json({ error: "CASHFREE_CLIENT_ID / CASHFREE_CLIENT_SECRET missing" }, { status: 500 });
    }

    const quote = calculateBpQuote(bpAmount, couponCode);
    const orderId = `BP_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const amount = quote.finalTotalInr;
    const udf1 = String(userId).trim().toUpperCase();

    const baseUrl =
      process.env.CASHFREE_ENV === "production"
        ? "https://api.cashfree.com/pg/orders"
        : "https://sandbox.cashfree.com/pg/orders";

    // Save order to topup_orders (PENDING) — same schema as PayU
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (sbUrl && sbKey) {
      await fetch(`${sbUrl}/rest/v1/topup_orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          order_id: orderId,
          user_id: udf1,
          bp_amount: quote.bpAmount,
          rate_inr: quote.rateInr,
          base_inr: quote.baseInr,
          coupon_code: quote.couponCode || null,
          discount_inr: quote.discountInr,
          charges_4pct_inr: quote.charges4PctInr,
          final_amount_inr: quote.finalTotalInr,
          status: "PENDING",
          payu_txnid: orderId,
        }),
      });
    }

    const res = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": "2023-08-01",
        "x-client-id": clientId,
        "x-client-secret": clientSecret,
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: amount,
        order_currency: "INR",
        customer_details: {
          customer_id: udf1,
          customer_phone: String(phone || "9999999999"),
          customer_email: String(email || "trader@bharatpips.in"),
        },
        order_meta: {
          return_url: `${req.nextUrl.origin}/?tab=wallet&cashfree_order={order_id}`,
        },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: data?.message || "Cashfree error" }, { status: 502 });
    }

    return NextResponse.json({ orderId, paymentSessionId: data.payment_session_id, quote });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Order create failed" }, { status: 500 });
  }
}
