import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  const battleId = req.nextUrl.searchParams.get('battleId') ?? '';
  return NextResponse.json({ ok: true, battleId, messages: [], history: [], leaderboard: [], strikes: 0 });
}
export async function POST() {
  return NextResponse.json({ ok: true });
}
