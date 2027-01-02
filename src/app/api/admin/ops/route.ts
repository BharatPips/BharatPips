import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
const supabaseServer = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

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
      if (error) return NextResponse.json({ ok: false, error: (error as { message?: string }).message || "Database operation failed" }, { status: 400 });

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
      if (error) return NextResponse.json({ ok: false, error: (error as { message?: string }).message || "Database operation failed" }, { status: 400 });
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
      if (error) return NextResponse.json({ ok: false, error: (error as { message?: string }).message || "Database operation failed" }, { status: 400 });

      await sb.from("admin_audit_logs").insert({
        actor_email: email,
        action: "COMP_SAVE",
        target: id,
        reason: `${payload.title} (${payload.visibility})`,
        meta: payload,
      });
      return NextResponse.json({ ok: true, id });
    }
      // removed orphan error guard
      return NextResponse.json({ ok: true });
    if (kind === "competition_close") {
      const id = String(body.id || body.competitionId || "").trim();
      if (!id) return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });
      const { error } = await supabaseServer.from("competitions").update({ status: "Closed", visibility: "HIDDEN" }).eq("id", id);
      if (error) return NextResponse.json({ ok: false, error: (error as { message?: string }).message || "Database operation failed" }, { status: 400 });
      return NextResponse.json({ ok: true, id, status: "Closed" });
    }
    if (kind === "competition_delete") {
      const id = String(body?.id || body?.competitionId || "").trim();
      if (!id) {
        return NextResponse.json({ ok: false, error: "Missing competition id" }, { status: 400 });
      }

      // 1. Delete child rows first (FK-safe)
      await supabaseServer.from("competition_ranks").delete().eq("competition_id", id);
      await supabaseServer.from("trading_accounts").delete().eq("account_type", "competition").eq("reference_id", id);

      // 2. Try hard delete
      const { error: delErr } = await supabaseServer.from("competitions").delete().eq("id", id);

      if (!delErr) {
        return NextResponse.json({ ok: true, id, deleted: true, method: "HARD_DELETE" });
      }

      // 3. Fallback: soft delete
      console.error("[competition_delete] hard delete failed, trying soft delete:", delErr?.message || "unknown");
      const { error: updErr } = await supabaseServer
        .from("competitions")
        .update({ status: "closed", visibility: "HIDDEN" })
        .eq("id", id);

      if (updErr) {
        return NextResponse.json({
          ok: false,
          error: `Delete failed: ${delErr?.message || "unknown"} / Soft-delete failed: ${updErr?.message || "unknown"}`,
        }, { status: 500 });
      }

      return NextResponse.json({ ok: true, id, deleted: true, method: "SOFT_DELETE" });
    }
    return NextResponse.json({ ok: false, error: "Unsupported kind" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}
