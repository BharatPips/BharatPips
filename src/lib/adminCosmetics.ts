export type AdminCosmeticId = "galaxy-root" | "emerald-sovereign" | "obsidian-titan";

export interface AdminCosmeticItem {
  id: AdminCosmeticId;
  name: string;
  tag: string;
  bannerGradient: string;
  bannerBorder: string;
  bannerGlow: string;
  avatarRing: string;
  avatarBg: string;
  accentHex: string;
}

export const ADMIN_COSMETICS: AdminCosmeticItem[] = [
  {
    id: "galaxy-root",
    name: "Galaxy Root Sovereign",
    tag: "ADMIN EXCLUSIVE",
    bannerGradient: "linear-gradient(125deg, #0b1020 0%, #1c1608 42%, #07261d 100%)",
    bannerBorder: "rgba(251, 191, 36, 0.65)",
    bannerGlow: "0 0 36px rgba(251, 191, 36, 0.24)",
    avatarRing: "ring-2 ring-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.45)]",
    avatarBg: "linear-gradient(135deg, #fbbf24 0%, #10b981 100%)",
    accentHex: "#fbbf24",
  },
  {
    id: "emerald-sovereign",
    name: "Emerald Vault Command",
    tag: "ROOT VAULT",
    bannerGradient: "linear-gradient(125deg, #061816 0%, #0d2a24 50%, #111827 100%)",
    bannerBorder: "rgba(52, 211, 153, 0.65)",
    bannerGlow: "0 0 36px rgba(16, 185, 129, 0.26)",
    avatarRing: "ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.45)]",
    avatarBg: "linear-gradient(135deg, #34d399 0%, #059669 100%)",
    accentHex: "#34d399",
  },
  {
    id: "obsidian-titan",
    name: "Obsidian Apex Arena",
    tag: "APEX ONLY",
    bannerGradient: "linear-gradient(125deg, #090b12 0%, #1e1b4b 55%, #0f172a 100%)",
    bannerBorder: "rgba(167, 139, 250, 0.65)",
    bannerGlow: "0 0 36px rgba(139, 92, 246, 0.24)",
    avatarRing: "ring-2 ring-violet-400 shadow-[0_0_24px_rgba(139,92,246,0.42)]",
    avatarBg: "linear-gradient(135deg, #a78bfa 0%, #f59e0b 100%)",
    accentHex: "#a78bfa",
  },
];

export function isAdminCosmeticOwner(uid?: string | null, role?: string | null): boolean {
  const id = String(uid || "").trim().toUpperCase();
  const r = String(role || "").trim().toLowerCase();
  return id === "BP001" || r.includes("admin") || r.includes("root");
}

export function getAdminCosmetic(id?: string | null): AdminCosmeticItem {
  return ADMIN_COSMETICS.find((x) => x.id === id) || ADMIN_COSMETICS[0];
}
