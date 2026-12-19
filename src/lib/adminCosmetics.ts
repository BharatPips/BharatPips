export type AdminGlyphKind = "orbit" | "prism" | "crown" | "core" | "shield" | "nova";

export interface AdminLogoItem {
  id: string;
  name: string;
  category: "Galaxy" | "Emerald" | "Obsidian" | "Solar" | "Cyber" | "Royal";
  glyph: AdminGlyphKind;
  avatarBg: string;
  avatarRing: string;
  accentHex: string;
  secondaryHex: string;
}

export interface AdminBannerItem {
  id: string;
  name: string;
  category: "Galaxy" | "Emerald" | "Obsidian" | "Solar" | "Cyber" | "Royal";
  bannerBg: string;
  bannerBorder: string;
  bannerGlow: string;
  accentHex: string;
  secondaryHex: string;
}

const PALETTES: Array<{
  category: AdminLogoItem["category"];
  prefix: string;
  bannerBg: string;
  bannerBorder: string;
  bannerGlow: string;
  avatarBg: string;
  avatarRing: string;
  accentHex: string;
  secondaryHex: string;
}> = [
  {
    category: "Galaxy",
    prefix: "Galaxy",
    bannerBg: "linear-gradient(125deg, #090d1a 0%, #241908 48%, #07261f 100%)",
    bannerBorder: "rgba(251, 191, 36, 0.75)",
    bannerGlow: "0 0 36px rgba(251, 191, 36, 0.28)",
    avatarBg: "linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #10b981 100%)",
    avatarRing: "ring-2 ring-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.58)]",
    accentHex: "#fbbf24",
    secondaryHex: "#34d399",
  },
  {
    category: "Emerald",
    prefix: "Emerald",
    bannerBg: "linear-gradient(125deg, #051614 0%, #0b2d26 52%, #0f172a 100%)",
    bannerBorder: "rgba(52, 211, 153, 0.75)",
    bannerGlow: "0 0 36px rgba(16, 185, 129, 0.3)",
    avatarBg: "linear-gradient(135deg, #6ee7b7 0%, #10b981 55%, #06b6d4 100%)",
    avatarRing: "ring-2 ring-emerald-300 shadow-[0_0_26px_rgba(16,185,129,0.58)]",
    accentHex: "#34d399",
    secondaryHex: "#22d3ee",
  },
  {
    category: "Obsidian",
    prefix: "Obsidian",
    bannerBg: "linear-gradient(125deg, #070911 0%, #1d163b 52%, #0b1324 100%)",
    bannerBorder: "rgba(167, 139, 250, 0.75)",
    bannerGlow: "0 0 36px rgba(139, 92, 246, 0.3)",
    avatarBg: "linear-gradient(135deg, #c4b5fd 0%, #8b5cf6 55%, #f59e0b 100%)",
    avatarRing: "ring-2 ring-violet-300 shadow-[0_0_26px_rgba(139,92,246,0.58)]",
    accentHex: "#a78bfa",
    secondaryHex: "#fbbf24",
  },
  {
    category: "Solar",
    prefix: "Solar",
    bannerBg: "linear-gradient(125deg, #150a06 0%, #3b1408 50%, #14111f 100%)",
    bannerBorder: "rgba(251, 113, 133, 0.75)",
    bannerGlow: "0 0 36px rgba(244, 63, 94, 0.28)",
    avatarBg: "linear-gradient(135deg, #fda4af 0%, #f43f5e 55%, #fb923c 100%)",
    avatarRing: "ring-2 ring-rose-300 shadow-[0_0_26px_rgba(244,63,94,0.55)]",
    accentHex: "#fb7185",
    secondaryHex: "#fb923c",
  },
  {
    category: "Cyber",
    prefix: "Cyber",
    bannerBg: "linear-gradient(125deg, #05111d 0%, #092942 52%, #0c1629 100%)",
    bannerBorder: "rgba(34, 211, 238, 0.75)",
    bannerGlow: "0 0 36px rgba(6, 182, 212, 0.3)",
    avatarBg: "linear-gradient(135deg, #67e8f9 0%, #06b6d4 55%, #6366f1 100%)",
    avatarRing: "ring-2 ring-cyan-300 shadow-[0_0_26px_rgba(34,211,238,0.58)]",
    accentHex: "#22d3ee",
    secondaryHex: "#818cf8",
  },
  {
    category: "Royal",
    prefix: "Royal",
    bannerBg: "linear-gradient(125deg, #120d04 0%, #2e2107 52%, #181326 100%)",
    bannerBorder: "rgba(250, 204, 21, 0.8)",
    bannerGlow: "0 0 38px rgba(250, 204, 21, 0.3)",
    avatarBg: "linear-gradient(135deg, #fef08a 0%, #eab308 55%, #ec4899 100%)",
    avatarRing: "ring-2 ring-yellow-300 shadow-[0_0_28px_rgba(250,204,21,0.58)]",
    accentHex: "#facc15",
    secondaryHex: "#f472b6",
  },
];

const SUFFIXES: Array<{ title: string; glyph: AdminGlyphKind }> = [
  { title: "Sovereign", glyph: "crown" },
  { title: "Orbit 3D", glyph: "orbit" },
  { title: "Prism Core", glyph: "prism" },
  { title: "Vault Shield", glyph: "shield" },
  { title: "Nova Engine", glyph: "nova" },
  { title: "Apex Node", glyph: "core" },
];

export const ADMIN_LOGOS: AdminLogoItem[] = PALETTES.flatMap((pal, pIdx) =>
  SUFFIXES.map((suf, sIdx) => ({
    id: pIdx === 0 && sIdx === 0 ? "logo-galaxy-root" : `logo-${pal.category.toLowerCase()}-${sIdx + 1}`,
    name: `${pal.prefix} ${suf.title} Logo`,
    category: pal.category,
    glyph: suf.glyph,
    avatarBg: pal.avatarBg,
    avatarRing: pal.avatarRing,
    accentHex: pal.accentHex,
    secondaryHex: pal.secondaryHex,
  }))
);

export const ADMIN_BANNERS: AdminBannerItem[] = PALETTES.flatMap((pal, pIdx) =>
  SUFFIXES.map((suf, sIdx) => ({
    id: pIdx === 0 && sIdx === 0 ? "banner-galaxy-root" : `banner-${pal.category.toLowerCase()}-${sIdx + 1}`,
    name: `${pal.prefix} ${suf.title} Banner`,
    category: pal.category,
    bannerBg: pal.bannerBg,
    bannerBorder: pal.bannerBorder,
    bannerGlow: pal.bannerGlow,
    accentHex: pal.accentHex,
    secondaryHex: pal.secondaryHex,
  }))
);

export const ADMIN_LOGO_STORAGE_KEY = "bp_admin_logo";
export const ADMIN_BANNER_STORAGE_KEY = "bp_admin_banner";
export const ADMIN_COSMETIC_EVENT = "bp-cosmetic-updated";

export function isAdminCosmeticOwner(uid?: string | null, role?: string | null): boolean {
  const id = String(uid || "").trim().toUpperCase();
  const r = String(role || "").trim().toLowerCase();
  return id === "BP001" || r.includes("admin") || r.includes("root");
}

export function getAdminLogo(id?: string | null): AdminLogoItem {
  return ADMIN_LOGOS.find((x) => x.id === id) || ADMIN_LOGOS[0];
}

export function getAdminBanner(id?: string | null): AdminBannerItem {
  return ADMIN_BANNERS.find((x) => x.id === id) || ADMIN_BANNERS[0];
}

export function readAdminLogoId(): string {
  if (typeof window === "undefined") return ADMIN_LOGOS[0].id;
  try {
    return localStorage.getItem(ADMIN_LOGO_STORAGE_KEY) || ADMIN_LOGOS[0].id;
  } catch {
    return ADMIN_LOGOS[0].id;
  }
}

export function readAdminBannerId(): string {
  if (typeof window === "undefined") return ADMIN_BANNERS[0].id;
  try {
    return localStorage.getItem(ADMIN_BANNER_STORAGE_KEY) || ADMIN_BANNERS[0].id;
  } catch {
    return ADMIN_BANNERS[0].id;
  }
}

export function writeAdminCosmeticSelection(logoId: string, bannerId: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ADMIN_LOGO_STORAGE_KEY, logoId);
    localStorage.setItem(ADMIN_BANNER_STORAGE_KEY, bannerId);
    window.dispatchEvent(new Event(ADMIN_COSMETIC_EVENT));
  } catch {
    // ignore storage failures
  }
}
