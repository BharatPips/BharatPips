export type BattleRole = "ADMIN" | "TRADER" | "SPECTATOR";

export interface BattleSessionClaim {
  battleId: string;
  userId: string;
  nickname: string;
  role: BattleRole;
  passVersion: number;
}

export const BATTLE_COOKIE_NAMES: Record<BattleRole, string> = {
  ADMIN: "bp_vip_admin",
  TRADER: "bp_vip_trader",
  SPECTATOR: "bp_vip_spectator",
};

export function encodeSessionClaim(claim: BattleSessionClaim): string {
  return Buffer.from(JSON.stringify(claim), "utf8").toString("base64url");
}

export function decodeSessionClaim(raw?: string | null): BattleSessionClaim | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (!parsed?.battleId || !parsed?.userId || !parsed?.role) return null;
    if (!["ADMIN", "TRADER", "SPECTATOR"].includes(parsed.role)) return null;
    return parsed as BattleSessionClaim;
  } catch {
    return null;
  }
}