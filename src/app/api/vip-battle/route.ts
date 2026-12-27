import { NextRequest, NextResponse } from "next/server";
import { authenticate, listBattles, createBattle, logAudit, listMyParticipations, listJoinRequests, getServiceClient } from "@/lib/vip-battle/db";
import { hashPasscode } from "@/lib/vip-battle/security";
import type { VipCreateBattleInput } from "@/lib/vip-battle/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });

  try {
    const battles = await listBattles({ isAdmin: Boolean(auth.isAdmin) });
    const myParticipations = auth.userId ? await listMyParticipations(auth.userId) : [];
    let myJoinRequests: any[] = [];
    if (auth.userId) {
      try {
        const sb = getServiceClient();
        const { data: reqs } = await sb.from("vip_battle_join_requests").select("*").eq("user_id", auth.userId);
        myJoinRequests = reqs || [];
      } catch {}
    }
    return NextResponse.json({ ok: true, battles, myParticipations, myJoinRequests, debugAuth: { userId: auth.userId, email: auth.email, isAdmin: auth.isAdmin } }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status || 401 });
  if (!auth.isAdmin) return NextResponse.json({ ok: false, error: "Admin only" }, { status: 403 });

  try {
    const body = (await req.json()) as VipCreateBattleInput;
    if (!body?.title || body.title.trim().length < 3) {
      return NextResponse.json({ ok: false, error: "Title kam se kam 3 letters" }, { status: 400 });
    }
    if (!body.trader_pass || !body.spectator_pass) {
      return NextResponse.json({ ok: false, error: "Trader aur Spectator passcode zaroori" }, { status: 400 });
    }
    if (body.trader_pass === body.spectator_pass) {
      return NextResponse.json({ ok: false, error: "Trader aur Spectator passcode alag hone chahiye" }, { status: 400 });
    }

    const traderHash = await hashPasscode(body.trader_pass);
    const spectatorHash = await hashPasscode(body.spectator_pass);

    const battle = await createBattle(
      {
        title: body.title.trim(),
        tier: body.tier || "PRO",
        mode: body.mode || "PRO_DD",
        visibility: body.visibility || "BOTH",
        starting_capital_inr: Math.max(1, Number(body.starting_capital_inr) || 100000),
        leverage: Math.max(1, Math.min(2000, Number(body.leverage) || 100)),
        duration_seconds: Math.max(60, Number(body.duration_seconds) || 7200),
        join_deadline: body.join_deadline ?? null,
        trader_seat_cap: Math.max(1, Number(body.trader_seat_cap) || 25),
        spectator_seat_cap: Math.max(1, Number(body.spectator_seat_cap) || 200),
        require_approval: Boolean(body.require_approval),
        auto_join: Boolean(body.auto_join ?? true),
        entry_fee_bp: Math.max(0, Number(body.entry_fee_bp) || 0),
        allowed_symbols: Array.isArray(body.allowed_symbols) ? body.allowed_symbols : ["XAUUSD", "BTCUSDT", "ETHUSDT", "EURUSD"],
        rules_json: body.rules_json || {},
        trader_pass: body.trader_pass,
        spectator_pass: body.spectator_pass,
      },
      auth.userId!,
      traderHash,
      spectatorHash
    );

    await logAudit({ battle_id: battle.id, admin_id: auth.userId!, action: "CREATE_BATTLE", target: battle.id });

    return NextResponse.json({ ok: true, battle }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

