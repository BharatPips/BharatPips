const OWNER_IDS = new Set(["BP001"]);
const OWNER_EMAILS = new Set(["bharatpipsofficial@gmail.com"]);

export function normalizeVipUserId(userId?: string | null): string {
  return String(userId ?? "").trim().replace(/^#+/, "").toUpperCase();
}

export function normalizeVipEmail(email?: string | null): string {
  return String(email ?? "").trim().toLowerCase();
}

export function isVipOwnerAdmin(userId?: string | null, email?: string | null): boolean {
  const id = normalizeVipUserId(userId);
  const mail = normalizeVipEmail(email);
  if (!id && !mail) return false;
  return OWNER_IDS.has(id) || OWNER_EMAILS.has(mail);
}
