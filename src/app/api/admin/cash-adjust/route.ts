import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) {
      return NextResponse.json({ ok: false, error: "Missing bearer token" }, { status: 401 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anonKey) {
      return NextResponse.json({ ok: false, error: "Supabase env missing" }, { status: 500 });
    }

    const body = await req.json();
    const targetUserId = String(body?.targetUserId || "").trim();
    const deltaBp = Number(body?.deltaBp);
    const reason = String(body?.reason || "Admin cash adjustment").trim();
    const idempotencyKey = String(body?.idempotencyKey || "").trim() || null;

    if (!targetUserId || !Number.isInteger(deltaBp) || deltaBp === 0) {
      return NextResponse.json({ ok: false, error: "Invalid targetUserId or deltaBp" }, { status: 400 });
    }

    const sb = createClient(url, serviceKey || anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data, error } = await sb.rpc("admin_adjust_bp", {
      p_target_user_id: targetUserId,
      p_delta_bp: deltaBp,
      p_reason: reason,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 403 });
    }

    return NextResponse.json({ ok: true, result: data?.[0] || null });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}
