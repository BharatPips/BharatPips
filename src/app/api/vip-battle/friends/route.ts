import { NextRequest, NextResponse } from "next/server";
import { authenticate, getServiceClient } from "@/lib/vip-battle/db";

export const dynamic = "force-dynamic";

async function loadFriendsMap(sb: any, userId: string) {
  const { data } = await sb.from("platform_settings").select("value").eq("key", `vip_friends:${userId}`).maybeSingle();
  const v = data?.value || {};
  return {
    sent: Array.isArray(v.sent) ? v.sent : [],
    incoming: Array.isArray(v.incoming) ? v.incoming : [],
    friends: Array.isArray(v.friends) ? v.friends : [],
  };
}

async function saveFriendsMap(sb: any, userId: string, val: any) {
  await sb.from("platform_settings").upsert(
    { key: `vip_friends:${userId}`, value: val, updated_at: new Date().toISOString() },
    { onConflict: "key" }
  );
}

export async function GET(req: NextRequest) {
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  const sb = getServiceClient();
  const map = await loadFriendsMap(sb, auth.userId!);
  return NextResponse.json({ ok: true, ...map }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });

  try {
    const body = await req.json();
    const action = String(body?.action || "").toUpperCase();
    const target = String(body?.targetUserId || "").trim().toUpperCase();
    if (!target || target === auth.userId) return NextResponse.json({ ok: false, error: "Invalid target" }, { status: 400 });

    const sb = getServiceClient();
    const meMap = await loadFriendsMap(sb, auth.userId!);
    const targetMap = await loadFriendsMap(sb, target);

    if (action === "SEND") {
      if (!meMap.sent.includes(target)) meMap.sent.push(target);
      if (!targetMap.incoming.includes(auth.userId!)) targetMap.incoming.push(auth.userId!);
    } else if (action === "ACCEPT") {
      meMap.incoming = meMap.incoming.filter((x: string) => x !== target);
      if (!meMap.friends.includes(target)) meMap.friends.push(target);
      targetMap.sent = targetMap.sent.filter((x: string) => x !== auth.userId);
      if (!targetMap.friends.includes(auth.userId!)) targetMap.friends.push(auth.userId!);
    } else if (action === "REJECT" || action === "REMOVE") {
      meMap.incoming = meMap.incoming.filter((x: string) => x !== target);
      meMap.sent = meMap.sent.filter((x: string) => x !== target);
      meMap.friends = meMap.friends.filter((x: string) => x !== target);
      targetMap.sent = targetMap.sent.filter((x: string) => x !== auth.userId);
      targetMap.incoming = targetMap.incoming.filter((x: string) => x !== auth.userId);
      targetMap.friends = targetMap.friends.filter((x: string) => x !== auth.userId);
    } else {
      return NextResponse.json({ ok: false, error: "Invalid action" }, { status: 400 });
    }

    await saveFriendsMap(sb, auth.userId!, meMap);
    await saveFriendsMap(sb, target, targetMap);
    return NextResponse.json({ ok: true, ...meMap });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
