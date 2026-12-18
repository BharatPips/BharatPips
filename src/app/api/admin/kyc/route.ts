import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const ALLOWED = new Set(["Unverified", "Pending", "Verified", "Needs Fix"]);

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) {
      return NextResponse.json({ ok: false, error: "Missing bearer token" }, { status: 401 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      return NextResponse.json({ ok: false, error: "Supabase env missing" }, { status: 500 });
    }

    const body = await req.json();
    const targetUserId = String(body?.targetUserId || "").trim();
    const status = String(body?.status || "").trim();
    const adminNote = String(body?.adminNote || "").trim();

    if (!targetUserId || !ALLOWED.has(status)) {
      return NextResponse.json({ ok: false, error: "Invalid targetUserId or status" }, { status: 400 });
    }

    const sb = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: authErr } = await sb.auth.getUser(token);
    const email = userData?.user?.email?.toLowerCase() || "";
    if (authErr || !email) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const { data: adminRow } = await sb
      .from("admin_users")
      .select("email")
      .ilike("email", email)
      .maybeSingle();

    if (!adminRow) {
      return NextResponse.json({ ok: false, error: "Forbidden: admin only" }, { status: 403 });
    }

    const { error: updErr } = await sb
      .from("profiles")
      .update({
        kyc_status: status,
        kyc_admin_note: adminNote,
        kyc_reviewed_by: email,
        kyc_reviewed_at: new Date().toISOString(),
      })
      .eq("user_id", targetUserId);

    if (updErr) {
      return NextResponse.json({ ok: false, error: updErr.message }, { status: 400 });
    }

    await sb.from("admin_audit_logs").insert({
      actor_email: email,
      action: `KYC_${status.toUpperCase().replace(/\s+/g, "_")}`,
      target: targetUserId,
      reason: adminNote || "Admin KYC review",
      meta: { status },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}
