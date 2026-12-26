import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerConfig } from "@/lib/coupons";

function settingsKey(accountKey: string) {
  return `terminal_state:${encodeURIComponent(accountKey)}`;
}

async function fetchClosedAccountKeys(cfg: { url: string; headers: Record<string, string> }): Promise<Set<string>> {
  const closed = new Set<string>();
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=like.account_status%25&select=key,value`,
      { headers: cfg.headers, cache: "no-store" }
    );
    const rows = await res.json().catch(() => []);
    if (Array.isArray(rows)) {
      for (const r of rows) {
        const status = String(r?.value?.status || "").toUpperCase();
        if (status === "CLOSED" || status === "DELETED" || status === "ENDED") {
          const id = String(r?.value?.accountKey || r?.key || "").replace(/^account_status:/, "");
          if (id) closed.add(decodeURIComponent(id));
        }
      }
    }
  } catch {}
  return closed;
}

export async function GET(req: NextRequest) {
  const action = (req.nextUrl.searchParams.get("action") || "").trim();
  const cfg = getSupabaseServerConfig();
  if (action === "LIST_ENDED") {
    if (!cfg) return NextResponse.json({ ok: true, endedKeys: [] });
    const closedSet = await fetchClosedAccountKeys(cfg);
    return NextResponse.json({ ok: true, endedKeys: [...closedSet] }, { headers: { "Cache-Control": "no-store" } });
  }
  const accountKey = (req.nextUrl.searchParams.get("accountKey") || "default").trim();
  if (!cfg) return NextResponse.json({ ok: false, state: null, ended: false }, { status: 200 });

  try {
    const closedSet = await fetchClosedAccountKeys(cfg);
    const ended = closedSet.has(accountKey) || [...closedSet].some((k) => accountKey.includes(k));
    const res = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(settingsKey(accountKey))}&select=value,updated_at&limit=1`,
      { headers: cfg.headers, cache: "no-store" }
    );
    const rows = await res.json().catch(() => []);
    const rawState = Array.isArray(rows) && rows[0]?.value ? rows[0].value : null;
    const state = rawState ? { ...rawState, ended: Boolean(rawState.ended || ended) } : null;
    return NextResponse.json({ ok: true, state, ended }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, state: null, ended: false }, { status: 200 });
  }
}

export async function POST(req: NextRequest) {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return NextResponse.json({ ok: false, error: "Supabase config missing" }, { status: 200 });

  const body = await req.json().catch(() => ({}));
  const accountKey = String(body?.accountKey || "default").trim();

  if (body?.action === "END_ACCOUNT") {
    const statusKey = `account_status:${encodeURIComponent(accountKey)}`;
    await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
      method: "POST",
      headers: { ...cfg.headers, Prefer: "return=minimal,resolution=merge-duplicates" },
      body: JSON.stringify({
        key: statusKey,
        value: { accountKey, status: "CLOSED", endedAt: new Date().toISOString() },
        updated_at: new Date().toISOString(),
      }),
      cache: "no-store",
    }).catch(() => {});
    return NextResponse.json({ ok: true, ended: true });
  }

  const closedSet = await fetchClosedAccountKeys(cfg);
  const ended = closedSet.has(accountKey) || [...closedSet].some((k) => accountKey.includes(k));
  const openTrades = ended ? [] : Array.isArray(body?.openTrades) ? body.openTrades : [];
  const closedTrades = Array.isArray(body?.closedTrades) ? body.closedTrades : [];
  const balance = Number(body?.balance);
  const realizedPnlInr = Number(body?.realizedPnlInr || 0);
  const usdInrRate = Number(body?.usdInrRate || 90);

  const payload = {
    accountKey,
    accountLabel: String(body?.accountLabel || ""),
    competitionLabel: String(body?.competitionLabel || ""),
    balance: Number.isFinite(balance) ? balance : 10000,
    realizedPnlInr: Number.isFinite(realizedPnlInr) ? realizedPnlInr : 0,
    openTrades,
    closedTrades,
    ended,
    updatedAt: new Date().toISOString(),
  };

  try {
    await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
      method: "POST",
      headers: { ...cfg.headers, Prefer: "return=minimal,resolution=merge-duplicates" },
      body: JSON.stringify({ key: settingsKey(accountKey), value: payload, updated_at: new Date().toISOString() }),
      cache: "no-store",
    });

    const allRows = [
      ...openTrades.map((t: any) => ({
        id: String(t.id),
        account_label: accountKey,
        competition_label: String(body?.competitionLabel || ""),
        symbol: String(t.symbol || "BTCUSDT"),
        side: t.side === "SELL" ? "SELL" : "BUY",
        status: "RUNNING",
        lot_size: Number(t.lotSize || 0.01),
        entry_price: Number(t.entryPrice || 0),
        leverage: Number(t.leverage || 10),
        usd_inr_rate: usdInrRate,
        swap_usd: Number(t.swap || 0),
        required_margin_inr: Number(t.requiredMargin || 0),
      })),
      ...closedTrades.slice(0, 100).map((t: any) => ({
        id: String(t.id),
        account_label: accountKey,
        competition_label: String(body?.competitionLabel || ""),
        symbol: String(t.symbol || "BTCUSDT"),
        side: t.side === "SELL" ? "SELL" : "BUY",
        status: "CLOSED",
        lot_size: Number(t.lotSize || 0.01),
        entry_price: Number(t.entryPrice || 0),
        exit_price: Number(t.exitPrice || t.entryPrice || 0),
        leverage: Number(t.leverage || 10),
        usd_inr_rate: usdInrRate,
        swap_usd: Number(t.swap || 0),
        required_margin_inr: Number(t.requiredMargin || 0),
        realized_pnl_usd: Number(t.realizedPnlUsd || 0),
        realized_pnl_inr: Number(t.realizedPnlInr || 0),
        close_reason: t.reason || "MANUAL",
        closed_at: t.closedAt || new Date().toISOString(),
      })),
    ];

    if (allRows.length > 0) {
      await fetch(`${cfg.url}/rest/v1/trading_trades?on_conflict=id`, {
        method: "POST",
        headers: { ...cfg.headers, Prefer: "return=minimal,resolution=merge-duplicates" },
        body: JSON.stringify(allRows),
        cache: "no-store",
      }).catch(() => {});
    }
    return NextResponse.json({ ok: true, ended });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Sync failed" }, { status: 200 });
  }
}

