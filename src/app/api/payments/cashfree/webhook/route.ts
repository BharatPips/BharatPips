import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const ts = req.headers.get("x-webhook-timestamp") || "";
  const sig = req.headers.get("x-webhook-signature") || "";
  const secret = process.env.CASHFREE_WEBHOOK_SECRET || "";

  const expected = crypto
    .createHmac("sha256", secret)
    .update(ts + rawBody)
    .digest("base64");

  if (!sig || sig !== expected) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody);
  const orderId = event?.data?.order?.order_id;
  const status = event?.data?.payment?.payment_status;

  if (status === "SUCCESS" && orderId) {
    // TODO: Idempotent DB update -> mark order PAID once & credit BP via RPC
  }

  return NextResponse.json({ ok: true });
}
