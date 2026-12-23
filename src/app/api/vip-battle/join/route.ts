import { NextRequest, NextResponse } from "next/server";
import { getVipBattleSupabase } from "@/lib/vip-battle/supabaseAdmin";
import {
  BATTLE_COOKIE_NAMES,
  decodeSessionClaim,
  encodeSessionClaim,
  type BattleRole,
} from "@/lib/vip-battle/sessionAuth";

export async function POST(req: NextRequest) {
  const supabase = getVipBattleSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "SUPABASE_NOT_CONFIGURED" }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const battleId = String(body?.battleId ?? "").trim();
  const passcode = String(body?.passcode ?? "").trim();
  const nickname = String(body?.nickname ?? "").trim();
  const requestedRole = String(body?.requestedRole ?? "TRADER").toUpperCase();

  const sessionClaim =
    decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.ADMIN)?.value) ??
    decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.TRADER)?.value) ??
    decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.SPECTATOR)?.value);

  const fixedUserId = req.headers.get("x-bp-user-id")?.trim() || sessionClaim?.userId || "";
  if (!fixedUserId) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  if (!battleId || !passcode) return NextResponse.json({ error: "BATTLE_AND_PASS_REQUIRED" }, { status: 400 });
  if (nickname.length < 2 || nickname.length > 24) {
    return NextResponse.json({ error: "NICKNAME_REQUIRED" }, { status: 400 });
  }
  if (!["TRADER", "SPECTATOR"].includes(requestedRole)) {
    return NextResponse.json({ error: "INVALID_ROLE" }, { status: 400 });
  }

  const role = requestedRole as BattleRole;

  const { data: battle, error: bErr } = await supabase
    .from("vip_battles")
    .select("id, title, status, seat_cap, pass_version, starting_capital_inr, trader_pass_hash, spectator_pass_hash")
    .eq("id", battleId)
    .maybeSingle();

  if (bErr || !battle) return NextResponse.json({ error: "BATTLE_NOT_FOUND" }, { status: 404 });
  if (battle.status === "ENDED") return NextResponse.json({ error: "BATTLE_ENDED" }, { status: 409 });

  const expectedHash = role === "TRADER" ? battle.trader_pass_hash : battle.spectator_pass_hash;
  if (!expectedHash || passcode !== expectedHash) {
    return NextResponse.json({ error: "INVALID_PASSCODE" }, { status: 403 });
  }

  const { count } = await supabase
    .from("vip_battle_participants")
    .select("id", { count: "exact", head: true })
    .eq("battle_id", battleId)
    .eq("role", role);

  if (typeof count === "number" && count >= Number(battle.seat_cap ?? 25)) {
    return NextResponse.json({ error: "SEAT_CAP_REACHED" }, { status: 409 });
  }

  const { data: dupNick } = await supabase
    .from("vip_battle_participants")
    .select("user_id")
    .eq("battle_id", battleId)
    .ilike("nickname", nickname)
    .neq("user_id", fixedUserId)
    .limit(1);

  const duplicateNicknameWarning = Boolean(dupNick && dupNick.length > 0);
  const passVersion = Number(battle.pass_version ?? 1);
  const startCap = Number(battle.starting_capital_inr ?? 100000);

  await supabase.from("vip_battle_profiles").upsert(
    { user_id: fixedUserId },
    { onConflict: "user_id", ignoreDuplicates: true }
  );

  await supabase.from("vip_battle_participants").upsert(
    {
      battle_id: battleId,
      user_id: fixedUserId,
      nickname,
      role,
      pass_version: passVersion,
      status: "ACTIVE",
      trading_enabled: role === "TRADER",
      balance_inr: startCap,
      equity_inr: startCap,
    },
    { onConflict: "battle_id,user_id,role" }
  );

  const claim = encodeSessionClaim({
    battleId,
    userId: fixedUserId,
    nickname,
    role,
    passVersion,
  });

  const res = NextResponse.json({
    ok: true,
    battleId,
    title: battle.title,
    fixedUserId,
    nickname,
    role,
    passVersion,
    duplicateNicknameWarning,
  });

  res.cookies.set(BATTLE_COOKIE_NAMES[role], claim, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return res;
}