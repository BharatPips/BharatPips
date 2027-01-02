import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const logs: string[] = [];
  const log = (msg: string) => {
    const line = `[comp-delete] ${msg}`;
    logs.push(line);
    console.log(line);
  };

  try {
    // 1. Auth
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return NextResponse.json({ ok: false, error: "Missing bearer token" }, { status: 401 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json({ ok: false, error: "Supabase env missing" }, { status: 500 });
    }

    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    });
    const { data: userData, error: authErr } = await userClient.auth.getUser(token);
    const email = userData?.user?.email?.toLowerCase() || "";
    if (authErr || !email) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const sb = createClient(url, serviceKey);

    const { data: adminRow } = await sb
      .from("admin_users")
      .select("email")
      .ilike("email", email)
      .maybeSingle();
    if (!adminRow) {
      return NextResponse.json({ ok: false, error: "Forbidden: admin only" }, { status: 403 });
    }

    // 2. Input
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id || "").trim();
    if (!id) {
      return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });
    }

    log(`admin=${email} id=${id}`);

    // 3. Delete child rows (FK-safe)
    const { error: ranksErr } = await sb.from("competition_ranks").delete().eq("competition_id", id);
    if (ranksErr) log(`child competition_ranks err: ${ranksErr.message}`);
    else log(`child competition_ranks deleted`);

    const { error: accErr } = await sb
      .from("trading_accounts")
      .delete()
      .eq("account_type", "competition")
      .eq("reference_id", id);
    if (accErr) log(`child trading_accounts err: ${accErr.message}`);
    else log(`child trading_accounts deleted`);

    // 4. Try hard delete
    const { error: delErr, count } = await sb.from("competitions").delete().eq("id", id).select();

    if (!delErr) {
      log(`HARD_DELETE success (count=${count})`);
      return NextResponse.json({
        ok: true,
        id,
        method: "HARD_DELETE",
        deleted: true,
        count: count ?? 0
      });
    }

    log(`hard delete failed: ${delErr.message} — trying soft delete`);

    // 5. Fallback soft delete
    const { error: updErr } = await sb
      .from("competitions")
      .update({ status: "closed", visibility: "HIDDEN" })
      .eq("id", id);

    if (updErr) {
      log(`soft delete failed: ${updErr.message}`);
      return NextResponse.json({
        ok: false,
        error: `Hard: ${delErr.message} | Soft: ${updErr.message}`,
        logs
      }, { status: 500 });
    }

    log(`SOFT_DELETE success`);
    return NextResponse.json({
      ok: true,
      id,
      method: "SOFT_DELETE",
      deleted: true
    });
  } catch (err: any) {
    log(`exception: ${err?.message || err}`);
    return NextResponse.json({
      ok: false,
      error: err?.message || "Unexpected error",
      logs
    }, { status: 500 });
  }
}
