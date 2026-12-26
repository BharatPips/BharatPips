import { NextRequest, NextResponse } from "next/server";
import { authenticate, getServiceClient } from "@/lib/vip-battle/db";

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
