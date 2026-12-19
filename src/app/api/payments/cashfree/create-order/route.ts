import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const PACKS: Record<string, { amountInr: number; bp: number }> = {
  STARTER_500: { amountInr: 500, bp: 500 },
  GROWTH_750: { amountInr: 750, bp: 200 },
  PRO_1000: { amountInr: 1000, bp: 300 },
};

export async function POST(req: NextRequest) {
  const { packId, userId, phone, email } = await req.json();
  const pack = PACKS[packId];
  if (!pack || !userId) {
    return NextResponse.json({ error: "Invalid pack or user" }, { status: 400 });
  }

  const orderId = `BP_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const baseUrl =
    process.env.CASHFREE_ENV === "production"
      ? "https://api.cashfree.com/pg/orders"
      : "https://sandbox.cashfree.com/pg/orders";

  const res = await fetch(baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-version": "2023-08-01",
      "x-client-id": process.env.CASHFREE_CLIENT_ID!,
      "x-client-secret": process.env.CASHFREE_CLIENT_SECRET!,
    },
    body: JSON.stringify({
      order_id: orderId,
      order_amount: pack.amountInr,
      order_currency: "INR",
      customer_details: {
        customer_id: String(userId),
        customer_phone: String(phone || "9999999999"),
        customer_email: String(email || "trader@bharatpips.in"),
      },
      order_meta: {
        return_url: `${req.nextUrl.origin}/wallet?order_id={order_id}`,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    return NextResponse.json({ error: data?.message || "Cashfree error" }, { status: 502 });
  }

  // TODO: Save orderId, userId, pack.amountInr, pack.bp, status='PENDING' in Supabase
  return NextResponse.json({ orderId, paymentSessionId: data.payment_session_id });
}
