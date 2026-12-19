import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const userId = (req.nextUrl.searchParams.get("userId") || "").trim().toUpperCase();
  if (!userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sbUrl || !sbKey) {
    return NextResponse.json({ orders: [], ledger: [], bpBalance: 0 });
  }

  const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };

  const [ordersRes, ledgerRes, profRes] = await Promise.all([
    fetch(`${sbUrl}/rest/v1/topup_orders?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=25`, { headers }),
    fetch(`${sbUrl}/rest/v1/wallet_ledger?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=25`, { headers }),
    fetch(`${sbUrl}/rest/v1/profiles?user_id=eq.${encodeURIComponent(userId)}&select=bp_balance&limit=1`, { headers }),
  ]);

  const [orders, ledger, prof] = await Promise.all([ordersRes.json(), ledgerRes.json(), profRes.json()]);
  const bpBalance = Array.isArray(prof) && prof[0] ? Number(prof[0].bp_balance || 0) : 0;

  return NextResponse.json({
    bpBalance,
    orders: Array.isArray(orders) ? orders : [],
    ledger: Array.isArray(ledger) ? ledger : [],
  });
}
