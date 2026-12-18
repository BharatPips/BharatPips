import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

async function getAdminClient(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return { error: "Missing bearer token", status: 401 as const };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return { error: "Supabase env missing", status: 500 as const };

  const sb = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: userData, error: authErr } = await sb.auth.getUser(token);
  const email = userData?.user?.email?.toLowerCase() || "";
  if (authErr || !email) return { error: "Unauthorized", status: 401 as const };

  const { data: adminRow } = await sb
    .from("admin_users")
    .select("email")
    .ilike("email", email)
    .maybeSingle();

  if (!adminRow) return { error: "Forbidden: admin only", status: 403 as const };
  return { sb, email };
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAdminClient(req);
    if ("error" in auth) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }
    const { sb, email } = auth;
    const body = await req.json();
    const kind = String(body?.kind || "");

    if (kind === "coupon_upsert") {
      const c = body.coupon || {};
      const payload = {
        code: String(c.code || "").trim().toUpperCase(),
        discount_type: c.discountType === "PERCENT" ? "PERCENT" : "BP",
        discount_value: Number(c.discountValue) || 0,
        min_topup_bp: Math.max(0, Number(c.minTopupBp) || 0),
        max_uses: Math.max(1, Number(c.maxUses) || 1),
        starts_at: c.startsAt || null,
        expires_at: c.expiresAt || null,
        is_active: Boolean(c.active ?? true),
      };
      if (!payload.code || payload.discount_value <= 0) {
        return NextResponse.json({ ok: false, error: "Invalid coupon payload" }, { status: 400 });
      }
      const { error } = await sb.from("coupons").upsert(payload, { onConflict: "code" });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      await sb.from("admin_audit_logs").insert({
        actor_email: email,
        action: "COUPON_SAVE",
        target: payload.code,
        reason: `${payload.discount_type} ${payload.discount_value} | min ${payload.min_topup_bp} | max ${payload.max_uses}`,
        meta: payload,
      });
      return NextResponse.json({ ok: true });
    }

    if (kind === "coupon_delete") {
      const code = String(body?.code || "").trim().toUpperCase();
      if (!code) return NextResponse.json({ ok: false, error: "Missing code" }, { status: 400 });
      const { error } = await sb.from("coupons").delete().eq("code", code);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      await sb.from("admin_audit_logs").insert({
        actor_email: email,
        action: "COUPON_DELETE",
        target: code,
        reason: "Deleted from Admin Control Center",
        meta: { code },
      });
      return NextResponse.json({ ok: true });
    }

    if (kind === "competition_upsert") {
      const comp = body.competition || {};
      const id = String(comp.id || `COMP-${Date.now()}`);
      const payload = {
        id,
        title: String(comp.title || "").trim(),
        entry_bp: Math.max(0, Number(comp.entryBp) || 0),
        capital_usd: Math.max(0, Number(comp.capitalUsd) || 5000),
        status: String(comp.status || "Live"),
        visibility: comp.visibility === "HIDDEN" ? "HIDDEN" : "LIVE",
        rules: comp.rules || {},
      };
      if (!payload.title) return NextResponse.json({ ok: false, error: "Title required" }, { status: 400 });
      const { error } = await sb.from("competitions").upsert(payload, { onConflict: "id" });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      await sb.from("admin_audit_logs").insert({
        actor_email: email,
        action: "COMP_SAVE",
        target: id,
        reason: `${payload.title} (${payload.visibility})`,
        meta: payload,
      });
      return NextResponse.json({ ok: true, id });
    }

    if (kind === "competition_delete") {
      const id = String(body?.id || "").trim();
      if (!id) return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });
      const { error } = await sb.from("competitions").delete().eq("id", id);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      await sb.from("admin_audit_logs").insert({
        actor_email: email,
        action: "COMP_DELETE",
        target: id,
        reason: "Deleted competition",
        meta: { id },
      });
      return NextResponse.json({ ok: true });
    }

    if (kind === "app_config_save") {
      const cfg = body.config || {};
      const { error } = await sb.from("app_config").upsert(
        {
          id: "global",
          maint_enabled: Boolean(cfg.maintEnabled),
          maint_title: String(cfg.maintTitle || "System Upgrade in Progress"),
          maint_eta: String(cfg.maintEta || "Jald hi live"),
          maint_msg: String(cfg.maintMsg || ""),
          pause_signups: Boolean(cfg.pauseSignups),
          pause_topups: Boolean(cfg.pauseTopups),
          pause_trades: Boolean(cfg.pauseTrades),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Unsupported kind" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}
