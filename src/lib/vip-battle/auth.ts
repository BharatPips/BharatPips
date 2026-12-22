export const ROOT_ADMIN_EMAIL = 'bharatpipsofficial@gmail.com';
export const ROOT_ADMIN_USER_ID = 'BP001';

export type VipRole = 'ADMIN' | 'TRADER' | 'SPECTATOR';

export interface ActorIdentity {
  email?: string | null;
  userId?: string | null;
}

export function isRootAdmin(actor?: ActorIdentity | null): boolean {
  if (!actor) return false;
  const email = String(actor.email ?? '').trim().toLowerCase();
  const uid = String(actor.userId ?? '').trim().toUpperCase();
  return email === ROOT_ADMIN_EMAIL || uid === ROOT_ADMIN_USER_ID;
}

export function resolvePassRole(
  passcode: string,
  traderPass: string,
  spectatorPass: string
): 'TRADER' | 'SPECTATOR' | null {
  const clean = String(passcode ?? '').trim();
  if (!clean) return null;
  if (clean === String(traderPass ?? '').trim()) return 'TRADER';
  if (clean === String(spectatorPass ?? '').trim()) return 'SPECTATOR';
  return null;
}