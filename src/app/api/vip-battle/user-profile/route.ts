import { NextRequest, NextResponse } from "next/server";
import { authenticate, getServiceClient } from "@/lib/vip-battle/db";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });

  try {
    const userId = String(req.nextUrl.searchParams.get("userId") || "").trim().toUpperCase();
    if (!userId) return NextResponse.json({ ok: false, error: "userId required" }, { status: 400 });

    const sb = getServiceClient();
    const { data: prof } = await sb.from("profiles").select("*").ilike("user_id", userId).maybeSingle();

    // Friends check
    const myKey = `vip_friends:${auth.userId}`;
    const targetKey = `vip_friends:${userId}`;
    const { data: rows } = await sb.from("platform_settings").select("key,value").in("key", [myKey, targetKey]);
    const myVal = rows?.find((r) => r.key === myKey)?.value || {};
    const targetVal = rows?.find((r) => r.key === targetKey)?.value || {};
    const sent = Array.isArray(myVal.sent) && myVal.sent.includes(userId);
    const incoming = Array.isArray(targetVal.sent) && targetVal.sent.includes(auth.userId);
    const friends = Array.isArray(myVal.friends) && myVal.friends.includes(userId);

    // Likes (profile_likes table ya users state — dono fallback)
    let likes = 0;
    let likedByMe = false;
    try {
      const { data: likesRows } = await sb
        .from("platform_settings")
        .select("value")
        .eq("key", "bp_profile_likes")
        .maybeSingle();
      const likesMap = (likesRows?.value || {}) as Record<string, any>;
      const entry = likesMap[userId];
      if (Array.isArray(entry)) {
        likes = entry.length;
        likedByMe = entry.includes(auth.userId);
      } else if (typeof entry === "number") {
        likes = entry;
      }
    } catch {}

    const isAdmin = isVipOwnerAdmin(userId, prof?.email || "");

    return NextResponse.json({
      ok: true,
      profile: {
        user_id: userId,
        nickname: prof?.nickname || prof?.full_name || prof?.name || userId,
        bio: prof?.bio || prof?.about || "",
        bp_balance: Number(prof?.bp_balance || 0),
        kyc_status: prof?.kyc_status || prof?.kyc || "Unverified",
        created_at: prof?.created_at || null,
        wins: Number(prof?.wins || 0),
        losses: Number(prof?.losses || 0),
        total_trades: Number(prof?.total_trades || prof?.trades_count || 0),
        streak: Number(prof?.streak || 0),
        style: prof?.trading_style || prof?.style || "",
        likes,
        likedByMe,
        is_admin: isAdmin,
      },
      friendState: {
        isSelf: auth.userId === userId,
        friends,
        sent,
        incoming,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });

  try {
    const body = await req.json();
    const userId = String(body?.userId || "").trim().toUpperCase();
    const action = String(body?.action || "").toUpperCase();
    if (!userId || !["LIKE", "UNLIKE"].includes(action)) {
      return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 });
    }
    if (userId === auth.userId) {
      return NextResponse.json({ ok: false, error: "Cannot like self" }, { status: 400 });
    }

    const sb = getServiceClient();
    const { data: row } = await sb
      .from("platform_settings")
      .select("value")
      .eq("key", "bp_profile_likes")
      .maybeSingle();

    const likesMap = (row?.value || {}) as Record<string, string[]>;
    const current = Array.isArray(likesMap[userId]) ? likesMap[userId] : [];

    if (action === "LIKE") {
      if (!current.includes(auth.userId!)) current.push(auth.userId!);
    } else {
      const idx = current.indexOf(auth.userId!);
      if (idx >= 0) current.splice(idx, 1);
    }

    likesMap[userId] = current;

    await sb.from("platform_settings").upsert(
      { key: "bp_profile_likes", value: likesMap, updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );

    return NextResponse.json({ ok: true, likes: current.length, likedByMe: current.includes(auth.userId!) });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
