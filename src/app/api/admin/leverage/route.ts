import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerConfig } from "@/lib/coupons";

export async function GET() {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return NextResponse.json({ leverage: 10, error: "Supabase config missing" }, { status: 200 });
  }

  const res = await fetch(
    `${cfg.url}/rest/v1/platform_settings?key=eq.trading_leverage&select=value,updated_at&limit=1`,
    { headers: cfg.headers, cache: "no-store" }
  );
  const rows = await res.json().catch(() => []);
  const val = Array.isArray(rows) && rows[0]?.value?.leverage ? Number(rows[0].value.leverage) : 10;
  const leverage = Number.isFinite(val) && val >= 1 ? val : 10;

  return NextResponse.json(
    { leverage, updated_at: Array.isArray(rows) && rows[0]?.updated_at ? rows[0].updated_at : null },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) {
    return NextResponse.json({ error: "Supabase config missing" }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const leverage = Number(body.leverage);
  if (!Number.isFinite(leverage) || leverage < 1 || leverage > 500) {
    return NextResponse.json({ error: "Leverage 1 se 500 ke beech hona chahiye" }, { status: 400 });
  }

  const res = await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
    method: "POST",
    headers: { ...cfg.headers, Prefer: "return=representation,resolution=merge-duplicates" },
    body: JSON.stringify({
      key: "trading_leverage",
      value: { leverage: Number(leverage.toFixed(2)) },
      updated_at: new Date().toISOString(),
    }),
    cache: "no-store",
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    return NextResponse.json({ error: data?.message || "Leverage update nahi hua" }, { status: res.status });
  }

  return NextResponse.json({
    ok: true,
    leverage: Number(leverage.toFixed(2)),
    updated_at: new Date().toISOString(),
  });
}
