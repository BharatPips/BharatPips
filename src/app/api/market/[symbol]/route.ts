import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BIQUOTE_BASE = "https://biquote.io";

// Tiny in-memory cache (1s) to avoid hammering biquote on every client poll
const cache = new Map<string, { ts: number; data: any }>();
const CACHE_MS = 1000;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await params;
  const sym = decodeURIComponent(symbol).toUpperCase();
  const interval = (req.nextUrl.searchParams.get("interval") || "1m").toLowerCase();
  const limit = Math.min(1000, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 300));

  const key = `${sym}|${interval}|${limit}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_MS) {
    return NextResponse.json(cached.data, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const url = `${BIQUOTE_BASE}/api/${encodeURIComponent(sym)}/ohlc?interval=${encodeURIComponent(interval)}&limit=${limit}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: `biquote ${res.status}` }, { status: 502 });
    }
    const data = await res.json();
    const bars = Array.isArray(data?.bars) ? data.bars : [];

    const candles = bars
      .map((b: any) => ({
        time: Math.floor(new Date(b.openTime).getTime() / 1000),
        open: Number(b.open),
        high: Number(b.high),
        low: Number(b.low),
        close: Number(b.close),
        volume: Number(b.volume ?? b.tickVolume ?? 0),
      }))
      .filter((c: any) => Number.isFinite(c.time) && c.open > 0 && c.close > 0)
      .sort((a: any, b: any) => a.time - b.time);

    const last = candles[candles.length - 1];
    const payload = {
      ok: true,
      symbol: sym,
      interval,
      candles,
      price: last?.close ?? null,
    };

    cache.set(key, { ts: Date.now(), data: payload });
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
