export type AdminGlyphKind = "crown" | "shield" | "prism" | "orbit" | "nova" | "core";

export interface AdminLogoItem {
  id: string;
  name: string;
  tier: "Sovereign" | "Vault" | "Apex";
  glyph: AdminGlyphKind;
  bg: string;
  border: string;
  glow: string;
  primary: string;
  secondary: string;
}

export const ADMIN_LOGOS: AdminLogoItem[] = [
  {
    id: "admin-sovereign-gold",
    name: "Sovereign Gold Crest",
    tier: "Sovereign",
    glyph: "crown",
    bg: "radial-gradient(circle at 30% 25%, #2a210b 0%, #0d111b 70%)",
    border: "rgba(251, 191, 36, 0.78)",
    glow: "0 0 24px rgba(251, 191, 36, 0.35)",
    primary: "#fbbf24",
    secondary: "#fef08a",
  },
  {
    id: "admin-emerald-sentinel",
    name: "Emerald Sentinel",
    tier: "Vault",
    glyph: "shield",
    bg: "radial-gradient(circle at 30% 25%, #092b24 0%, #0b1118 72%)",
    border: "rgba(52, 211, 153, 0.78)",
    glow: "0 0 24px rgba(16, 185, 129, 0.35)",
    primary: "#34d399",
    secondary: "#a7f3d0",
  },
  {
    id: "admin-obsidian-prism",
    name: "Obsidian Prism",
    tier: "Apex",
    glyph: "prism",
    bg: "radial-gradient(circle at 30% 25%, #22173d 0%, #0a0d16 72%)",
    border: "rgba(167, 139, 250, 0.78)",
    glow: "0 0 24px rgba(139, 92, 246, 0.35)",
    primary: "#c4b5fd",
    secondary: "#fbbf24",
  },
  {
    id: "admin-cyber-orbit",
    name: "Cyber Command Core",
    tier: "Apex",
    glyph: "orbit",
    bg: "radial-gradient(circle at 30% 25%, #09263a 0%, #090e17 72%)",
    border: "rgba(34, 211, 238, 0.78)",
    glow: "0 0 24px rgba(6, 182, 212, 0.35)",
    primary: "#22d3ee",
    secondary: "#bae6fd",
  },
  {
    id: "admin-nova-pip",
    name: "Nova Pip Matrix",
    tier: "Vault",
    glyph: "nova",
    bg: "radial-gradient(circle at 30% 25%, #33131d 0%, #0c0e16 72%)",
    border: "rgba(251, 113, 133, 0.75)",
    glow: "0 0 24px rgba(244, 63, 94, 0.32)",
    primary: "#fb7185",
    secondary: "#fde68a",
  },
  {
    id: "admin-root-monolith",
    name: "Root Monolith",
    tier: "Sovereign",
    glyph: "core",
    bg: "radial-gradient(circle at 30% 25%, #1f2430 0%, #080a0f 75%)",
    border: "rgba(245, 158, 11, 0.72)",
    glow: "0 0 24px rgba(245, 158, 11, 0.28)",
    primary: "#f59e0b",
    secondary: "#34d399",
  },
];

export const ADMIN_LOGO_STORAGE_KEY = "bp_admin_logo";
export const ADMIN_COSMETIC_EVENT = "bp-cosmetic-updated";

export function isAdminCosmeticOwner(uid?: string | null, role?: string | null): boolean {
  const id = String(uid || "").trim().toUpperCase();
  const r = String(role || "").trim().toLowerCase();
  return id === "BP001" || r.includes("admin") || r.includes("root");
}

export function getAdminLogo(id?: string | null): AdminLogoItem {
  return ADMIN_LOGOS.find((x) => x.id === id) || ADMIN_LOGOS[0];
}

export function readAdminLogoId(): string {
  if (typeof window === "undefined") return ADMIN_LOGOS[0].id;
  try {
    return localStorage.getItem(ADMIN_LOGO_STORAGE_KEY) || ADMIN_LOGOS[0].id;
  } catch {
    return ADMIN_LOGOS[0].id;
  }
}

export function writeAdminLogoId(id: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ADMIN_LOGO_STORAGE_KEY, id);
    window.dispatchEvent(new Event(ADMIN_COSMETIC_EVENT));
  } catch {
    // ignore storage failures
  }
}
