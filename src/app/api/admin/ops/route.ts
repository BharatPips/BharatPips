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
      const activeFlag = Boolean(c.active ?? true);
      const maxUses = Math.max(1, Number(c.maxUses) || 1);
      const minTopup = Math.max(0, Number(c.minTopupBp) || 0);
      const expiresAt = c.expiresAt || null;
      const discountType = c.discountType === "PERCENT" ? "PERCENT" : "BP";
      const discountValue = Number(c.discountValue) || 0;

      const payload: Record<string, unknown> = {
        code: String(c.code || "").trim().toUpperCase(),
        discount_type: discountType,
        discount_value: discountValue,
        reward_bp: discountType === "BP" ? discountValue : 0,
        min_topup_bp: minTopup,
        min_topup_inr: minTopup,
        max_uses: maxUses,
        max_total_uses: maxUses,
        starts_at: c.startsAt || null,
        expires_at: expiresAt,
        valid_until: expiresAt ? String(expiresAt).slice(0, 10) : null,
        is_active: activeFlag,
        active: activeFlag,
      };

      if (!payload.code || discountValue <= 0) {
        return NextResponse.json({ ok: false, error: "Invalid coupon payload" }, { status: 400 });
      }

      const { error } = await sb.from("coupons").upsert(payload, { onConflict: "code" });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });

      await sb.from("admin_audit_logs").insert({
        actor_email: email,
        action: "COUPON_SAVE",
        target: String(payload.code),
        reason: `${discountType} ${discountValue} | min ${minTopup} | max ${maxUses}`,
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
      const rulesObj = comp.rules || {};
      const payload = {
        id,
        title: String(comp.title || "").trim(),
        entry_type: Math.max(0, Number(comp.entryBp) || 0) > 0 ? "BP" : "FREE",
        entry_bp: Math.max(0, Number(comp.entryBp) || 0),
        min_entries: Math.max(1, Number(comp.minEntries) || 1),
        max_entries: Math.max(1, Number(comp.maxEntries) || 500),
        prize_pool_bp: Math.max(0, Number(comp.prizePoolBp) || 0),
        capital_usd: Math.max(0, Number(comp.capitalUsd) || 5000),
        status: String(comp.status || "Live"),
        visibility: comp.visibility === "HIDDEN" ? "HIDDEN" : "LIVE",
        rules: rulesObj,
        rules_json: rulesObj,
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
      const { error } = await sb.from("competitions").delete().or(`id.eq.${id},competition_id.eq.${id}`);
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
      const maintOn = Boolean(cfg.maintEnabled ?? cfg.maintenanceEnabled);
      const maintTitle = String(cfg.maintTitle ?? cfg.maintenanceTitle ?? "System Upgrade in Progress");
      const maintEta = String(cfg.maintEta ?? cfg.maintenanceEta ?? "Jald hi live");
      const maintMsg = String(cfg.maintMsg ?? cfg.maintenanceMessage ?? "");

      const { error } = await sb.from("app_config").upsert(
        {
          id: "global",
          maintenance_enabled: maintOn,
          maintenance_title: maintTitle,
          maintenance_eta: maintEta,
          maintenance_message: maintMsg,
          maint_enabled: maintOn,
          maint_title: maintTitle,
          maint_eta: maintEta,
          maint_msg: maintMsg,
          pause_signups: Boolean(cfg.pauseSignups),
          pause_topups: Boolean(cfg.pauseTopups),
          pause_trades: Boolean(cfg.pauseTrades),
          updated_by: email,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (kind === "competition_close") {
      const id = String(body.id || body.competitionId || "").trim();
      if (!id) return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });
      const { error } = await supabaseAdmin
        .from("competitions")
        .update({ status: "Closed", visibility: "HIDDEN" })
        .eq("id", id);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, id, status: "Closed" });
    }
    if (kind === "competition_delete") {
      const id = String(body.id || body.competitionId || "").trim();
      if (!id) return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });
      const { error } = await supabaseAdmin
        .from("competitions")
        .delete()
        .eq("id", id);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, id, deleted: true });
    }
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
