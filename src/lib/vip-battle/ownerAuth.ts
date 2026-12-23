import { NextRequest } from "next/server";
import { BATTLE_COOKIE_NAMES, decodeSessionClaim } from "@/lib/vip-battle/sessionAuth";

export const OWNER_USER_IDS = new Set(["BP001"]);
export const OWNER_EMAILS = new Set(["bharatpipsofficial@gmail.com"]);

export function normalizeId(val?: string | null): string {
  return String(val ?? "").trim().replace(/^#/, "").toUpperCase();
}

export function normalizeEmail(val?: string | null): string {
  return String(val ?? "").trim().toLowerCase();
}

export function isBattleOwner(userId?: string | null, email?: string | null): boolean {
  const id = normalizeId(userId);
  const mail = normalizeEmail(email);
  return OWNER_USER_IDS.has(id) || OWNER_EMAILS.has(mail);
}

export function verifyAdminRequest(req: NextRequest): { ok: boolean; actorId: string } {
  const adminClaim = decodeSessionClaim(req.cookies.get(BATTLE_COOKIE_NAMES.ADMIN)?.value);
  const headerId = req.headers.get("x-bp-user-id");
  const headerEmail = req.headers.get("x-bp-email");

  if (adminClaim?.role === "ADMIN" && isBattleOwner(adminClaim.userId, headerEmail)) {
    return { ok: true, actorId: normalizeId(adminClaim.userId) };
  }
  if (isBattleOwner(headerId, headerEmail)) {
    return { ok: true, actorId: normalizeId(headerId) || "BP001" };
  }
  return { ok: false, actorId: normalizeId(headerId) || "UNKNOWN" };
}