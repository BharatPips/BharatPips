export const ROOT_ADMIN_EMAIL = "bharatpipsofficial@gmail.com";
export const ROOT_ADMIN_ID = "BP001";

export function isRootAdminSession(params?: {
  email?: string | null;
  userId?: string | null;
}): boolean {
  const email = (params?.email ?? "").trim().toLowerCase();
  const userId = (params?.userId ?? "").trim().toUpperCase();
  return email === ROOT_ADMIN_EMAIL || userId === ROOT_ADMIN_ID;
}
