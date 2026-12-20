import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { calculateBpQuote } from "@/lib/bpQuote";

export async function POST(req: NextRequest) {
  try {
    const { bpAmount, couponCode, userId, email, phone, firstname } = await req.json();
    if (!userId) {
      return NextResponse.json({ error: "userId required" }, { status: 400 });
    }

    const key = (process.env.PAYU_MERCHANT_KEY || "").trim();
    const salt = (process.env.PAYU_MERCHANT_SALT || "").trim();
    if (!key || !salt) {
      return NextResponse.json({ error: "PAYU_MERCHANT_KEY / PAYU_MERCHANT_SALT missing" }, { status: 500 });
    }

    const quote = calculateBpQuote(bpAmount, couponCode);
    const txnid = `BP_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const amount = quote.finalTotalInr.toFixed(2);
    const productinfo = `BP_TOPUP_${quote.bpAmount}`;
    const name = String(firstname || "Trader").trim();
    const mail = String(email || "trader@bharatpips.in").trim();
    const udf1 = String(userId).trim().toUpperCase();

    // PayU formula: sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||salt)
    const udf1Val = String(udf1 ?? "").trim();
const udf2Val = ""; const udf3Val = ""; const udf4Val = ""; const udf5Val = "";
const hashStr = `${key}|${txnid}|${amount}|${productinfo}|${name}|${mail}|${udf1Val}|${udf2Val}|${udf3Val}|${udf4Val}|${udf5Val}||||||${salt}`;
    const hash = crypto.createHash("sha512").update(hashStr).digest("hex");

    const actionUrl =
      process.env.PAYU_ENV === "production"
        ? "https://secure.payu.in/_payment"
        : "https://test.payu.in/_payment";

    const origin = req.nextUrl.origin;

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
          order_id: txnid,
          user_id: udf1: udf1Val,
        udf2: "",
        udf3: "",
        udf4: "",
        udf5: "",
          bp_amount: quote.bpAmount,
          rate_inr: quote.rateInr,
          base_inr: quote.baseInr,
          coupon_code: quote.couponCode || null,
          discount_inr: quote.discountInr,
          charges_4pct_inr: quote.charges4PctInr,
          final_amount_inr: quote.finalTotalInr,
          status: "PENDING",
          payu_txnid: txnid,
        }),
      });
    }

    return NextResponse.json({
      actionUrl,
      quote,
      fields: {
        key,
        txnid,
        amount,
        productinfo,
        firstname: name,
        email: mail,
        phone: String(phone || "9999999999"),
        udf1,
        surl: `${origin}/api/payments/payu/webhook`,
        furl: `${origin}/api/payments/payu/webhook`,
        hash,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Order create failed" }, { status: 500 });
  }
}
