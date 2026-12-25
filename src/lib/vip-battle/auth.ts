export const VIP_ADMIN_ID = "BP001";
export const VIP_ADMIN_EMAIL = "bharatpipsofficial@gmail.com";

export function normalizeVipUserId(userId?: string | null): string {
  return String(userId ?? "").trim().replace(/^#/, "").toUpperCase();
}

export function normalizeVipEmail(email?: string | null): string {
  return String(email ?? "").trim().toLowerCase();
}

export function isVipOwnerAdmin(userId?: string | null, email?: string | null): boolean {
  const id = normalizeVipUserId(userId);
  const mail = normalizeVipEmail(email);
  return id === VIP_ADMIN_ID || mail === VIP_ADMIN_EMAIL;
}