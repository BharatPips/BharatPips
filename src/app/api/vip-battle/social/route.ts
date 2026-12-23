import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import { BATTLE_COOKIE_NAMES, decodeSessionClaim } from "@/lib/vip-battle/sessionAuth";

const rateMap = new Map<string, number[]>();

function checkRateLimit(key: string, maxPerMin = 20): boolean {
  const now = Date.now();
  const list = (rateMap.get(key) ?? []).filter((t) => now - t < 60_000);
  if (list.length >= maxPerMin) return false;
  list.push(now);
  rateMap.set(key, list);
  return true;
}

function resolveClaim(req: NextRequest) {
  return (
    decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.ADMIN)?.value) ??
    decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.TRADER)?.value) ??
    decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.SPECTATOR)?.value)
  );
}

export async function GET(req: NextRequest) {
  const battleId = (req.nextUrl.searchParams.get("battleId") ?? "").trim();
  const profileUserId = (req.nextUrl.searchParams.get("profileUserId") ?? "").trim();
  if (!battleId) return NextResponse.json({ error: "BATTLE_ID_REQUIRED" }, { status: 400 });

  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ battleId, messages: [], profile: null });
  }

  if (profileUserId) {
    const [{ data: profile }, { data: participant }] = await Promise.all([
      supabase
        .from("vip_battle_profiles")
        .select("user_id, bio, battles_played, wins, best_rank, biggest_comeback_pct")
        .eq("user_id", profileUserId)
        .maybeSingle(),
      supabase
        .from("vip_battle_participants")
        .select("user_id, nickname, role")
        .eq("battle_id", battleId)
        .eq("user_id", profileUserId)
        .order("joined_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    return NextResponse.json({
      profile: {
        fixedId: profileUserId,
        nickname: participant?.nickname ?? profileUserId,
        role: participant?.role ?? "SPECTATOR",
        bio: profile?.bio ?? "",
        battlesPlayed: profile?.battles_played ?? 0,
        wins: profile?.wins ?? 0,
        bestRank: profile?.best_rank ?? 999,
        biggestComebackPct: Number(profile?.biggest_comeback_pct ?? 0),
      },
    });
  }

  const { data: messages, error } = await supabase
    .from("vip_battle_messages")
    .select("id, battle_id, sender_user_id, sender_nickname, sender_role, body, created_at")
    .eq("battle_id", battleId)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) return NextResponse.json({ error: "CHAT_LOAD_FAILED" }, { status: 500 });
  return NextResponse.json({ battleId, messages: messages ?? [] });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const battleId = String(body?.battleId ?? "").trim();
  const message = String(body?.message ?? "").trim();

  if (!battleId || !message) return NextResponse.json({ error: "EMPTY_MESSAGE" }, { status: 400 });
  if (message.length > 400) return NextResponse.json({ error: "MESSAGE_TOO_LONG" }, { status: 400 });

  const claim = resolveClaim(req);
  const headerRole = req.headers.get("x-bp-role");
  const senderRole = claim?.role ?? (headerRole && ["ADMIN", "TRADER", "SPECTATOR"].includes(headerRole) ? headerRole : null);
  const senderUserId = claim?.userId ?? req.headers.get("x-bp-user-id")?.trim() ?? "";
  const senderNickname = claim?.nickname ?? senderUserId;

  if (!senderRole || !senderUserId) {
    return NextResponse.json({ error: "ROOM_MEMBERSHIP_REQUIRED" }, { status: 403 });
  }
  if (!checkRateLimit(`${battleId}:${senderUserId}`)) {
    return NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });
  }

  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: true, battleId, senderUserId, senderNickname, senderRole, message });
  }

  if (claim) {
    const { data: battle } = await supabase
      .from("vip_battles")
      .select("pass_version")
      .eq("id", battleId)
      .maybeSingle();
    if (battle && Number(battle.pass_version) !== Number(claim.passVersion)) {
      return NextResponse.json({ error: "PASS_ROTATED_REJOIN_REQUIRED" }, { status: 403 });
    }
  }

  const { data: inserted, error } = await supabase
    .from("vip_battle_messages")
    .insert({
      battle_id: battleId,
      sender_user_id: senderUserId,
      sender_nickname: senderNickname,
      sender_role: senderRole,
      body: message,
    })
    .select("id, battle_id, sender_user_id, sender_nickname, sender_role, body, created_at")
    .single();

  if (error) return NextResponse.json({ error: "CHAT_INSERT_FAILED" }, { status: 500 });
  return NextResponse.json({ ok: true, message: inserted });
}