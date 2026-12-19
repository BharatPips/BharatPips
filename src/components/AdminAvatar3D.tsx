"use client";

import React, { useEffect, useState } from "react";
import {
  ADMIN_BANNERS,
  ADMIN_COSMETIC_EVENT,
  ADMIN_LOGOS,
  AdminBannerItem,
  AdminLogoItem,
  getAdminBanner,
  getAdminLogo,
  isAdminCosmeticOwner,
  readAdminBannerId,
  readAdminLogoId,
  writeAdminCosmeticSelection,
} from "@/lib/adminCosmetics";

function Glyph3D({ item }: { item: AdminLogoItem }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-9 w-9 animate-[spin_14s_linear_infinite] drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)]"
    >
      {item.glyph === "crown" && (
        <>
          <polygon points="10,46 16,20 32,34 48,20 54,46" fill="#090d16" stroke={item.accentHex} strokeWidth="3" />
          <circle cx="32" cy="16" r="5" fill={item.secondaryHex} />
        </>
      )}
      {item.glyph === "orbit" && (
        <>
          <circle cx="32" cy="32" r="12" fill="#090d16" stroke={item.accentHex} strokeWidth="3" />
          <ellipse cx="32" cy="32" rx="24" ry="9" fill="none" stroke={item.secondaryHex} strokeWidth="2.4" transform="rotate(-24 32 32)" />
        </>
      )}
      {item.glyph === "prism" && (
        <>
          <polygon points="32,8 54,24 46,54 18,54 10,24" fill="#090d16" stroke={item.accentHex} strokeWidth="3" />
          <line x1="32" y1="8" x2="32" y2="54" stroke={item.secondaryHex} strokeWidth="2.2" />
        </>
      )}
      {item.glyph === "shield" && (
        <>
          <path d="M32 9 L52 17 V32 C52 45 43 53 32 57 C21 53 12 45 12 32 V17 Z" fill="#090d16" stroke={item.accentHex} strokeWidth="3" />
          <circle cx="32" cy="32" r="7" fill={item.secondaryHex} />
        </>
      )}
      {item.glyph === "nova" && (
        <polygon points="32,7 39,25 57,32 39,39 32,57 25,39 7,32 25,25" fill="#090d16" stroke={item.accentHex} strokeWidth="3" />
      )}
      {item.glyph === "core" && (
        <>
          <rect x="15" y="15" width="34" height="34" rx="9" fill="#090d16" stroke={item.accentHex} strokeWidth="3" />
          <rect x="24" y="24" width="16" height="16" rx="4" fill={item.secondaryHex} />
        </>
      )}
    </svg>
  );
}

export function AdminAvatar3D({
  userId,
  role,
  size = "md",
  logoId,
}: {
  userId?: string | null;
  role?: string | null;
  size?: "sm" | "md" | "lg";
  logoId?: string | null;
}) {
  const [activeId, setActiveId] = useState<string>(() => logoId || readAdminLogoId());
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (logoId) {
      setActiveId(logoId);
      return;
    }
    const sync = () => setActiveId(readAdminLogoId());
    sync();
    window.addEventListener(ADMIN_COSMETIC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ADMIN_COSMETIC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [logoId]);

  if (!isAdminCosmeticOwner(userId, role)) return null;

  const item = getAdminLogo(activeId);
  const dims =
    size === "sm"
      ? "h-10 w-10 rounded-xl"
      : size === "lg"
      ? "h-16 w-16 rounded-2xl"
      : "h-14 w-14 rounded-2xl";

  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const rx = ((e.clientY - r.top) / r.height - 0.5) * -28;
        const ry = ((e.clientX - r.left) / r.width - 0.5) * 28;
        setTilt({ x: rx, y: ry });
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className={`relative flex items-center justify-center overflow-hidden transition-transform duration-200 ${dims} ${item.avatarRing}`}
      style={{
        background: item.avatarBg,
        transform: `perspective(600px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) translateZ(8px)`,
      }}
      title={`${item.name} (Admin Exclusive)`}
    >
      <div className="pointer-events-none absolute -inset-2 animate-pulse rounded-full bg-white/15 blur-md" />
      <Glyph3D item={item} />
    </div>
  );
}

export function AdminBanner3D({
  userId,
  role,
  bannerId,
  username,
  children,
}: {
  userId?: string | null;
  role?: string | null;
  bannerId?: string | null;
  username?: string;
  children?: React.ReactNode;
}) {
  const [activeId, setActiveId] = useState<string>(() => bannerId || readAdminBannerId());
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (bannerId) {
      setActiveId(bannerId);
      return;
    }
    const sync = () => setActiveId(readAdminBannerId());
    sync();
    window.addEventListener(ADMIN_COSMETIC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ADMIN_COSMETIC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [bannerId]);

  const isAdmin = isAdminCosmeticOwner(userId, role);
  const banner: AdminBannerItem = getAdminBanner(activeId);

  if (!isAdmin) return <>{children}</>;

  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
        const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
        setTilt({ x: rx, y: ry });
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative overflow-hidden rounded-2xl border transition-transform duration-200"
      style={{
        background: banner.bannerBg,
        borderColor: banner.bannerBorder,
        boxShadow: banner.bannerGlow,
        transform: `perspective(1100px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
      }}
    >
      {/* Animated 3D depth layers between banner & avatar */}
      <div
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full opacity-35 blur-2xl animate-pulse"
        style={{ background: banner.accentHex }}
      />
      <div
        className="pointer-events-none absolute -left-12 -bottom-14 h-44 w-44 rounded-full opacity-25 blur-2xl"
        style={{ background: banner.secondaryHex }}
      />
      {username && (
        <div className="pointer-events-none relative z-10 flex items-center justify-between px-4 pt-2.5 text-[11px] font-mono text-amber-200/90">
          <span className="truncate">{username}</span>
          <span className="text-emerald-300/90">{banner.name}</span>
        </div>
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function AdminVaultModal({
  open,
  onClose,
  viewerUserId,
  viewerRole,
  username,
  selectedLogoId,
  selectedBannerId,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  viewerUserId?: string | null;
  viewerRole?: string | null;
  username?: string;
  selectedLogoId: string;
  selectedBannerId: string;
  onApply: (logoId: string, bannerId: string) => void;
}) {
  const [tab, setTab] = useState<"logos" | "banners">("logos");
  const [category, setCategory] = useState<string>("All");
  const [draftLogo, setDraftLogo] = useState<string>(selectedLogoId);
  const [draftBanner, setDraftBanner] = useState<string>(selectedBannerId);

  useEffect(() => {
    setDraftLogo(selectedLogoId);
    setDraftBanner(selectedBannerId);
  }, [selectedLogoId, selectedBannerId, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const canEquip = isAdminCosmeticOwner(viewerUserId, viewerRole);
  const categories = ["All", "Galaxy", "Emerald", "Obsidian", "Solar", "Cyber", "Royal"];

  const logos =
    category === "All" ? ADMIN_LOGOS : ADMIN_LOGOS.filter((x) => x.category === category);
  const banners =
    category === "All" ? ADMIN_BANNERS : ADMIN_BANNERS.filter((x) => x.category === category);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-400/45 bg-[#0d1220] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold text-amber-300">Admin 3D Logo & Banner Vault</h3>
            <p className="text-xs text-slate-400">
              Separate 3D Logos & Banners — visible to all visitors on Admin ID, equippable only by Root Admin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vault"
            className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            ✕ Close
          </button>
        </div>

        {/* Live combined 3D stage with user's actual username */}
        <div className="border-b border-white/10 bg-[#090d18] px-5 py-3.5">
          <AdminBanner3D
            userId="BP001"
            role="admin"
            bannerId={draftBanner}
            username={username || "Admin"}
          >
            <div className="flex items-center gap-3.5 px-4 py-3">
              <AdminAvatar3D userId="BP001" role="admin" size="lg" logoId={draftLogo} />
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{username || "Admin"}</div>
                <div className="text-[11px] text-amber-200/90 truncate">
                  {getAdminLogo(draftLogo).name} • {getAdminBanner(draftBanner).name}
                </div>
              </div>
            </div>
          </AdminBanner3D>
        </div>

        {/* Separate Logo / Banner tabs + category filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-2.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("logos")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                tab === "logos" ? "bg-amber-400 text-slate-950" : "bg-[#151d30] text-slate-300"
              }`}
            >
              3D Logos ({ADMIN_LOGOS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("banners")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                tab === "banners" ? "bg-emerald-400 text-slate-950" : "bg-[#151d30] text-slate-300"
              }`}
            >
              3D Banners ({ADMIN_BANNERS.length})
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  category === cat ? "bg-white text-slate-950" : "bg-[#151d30] text-slate-300"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 md:grid-cols-3">
          {tab === "logos"
            ? logos.map((item) => {
                const picked = item.id === draftLogo;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!canEquip}
                    onClick={() => canEquip && setDraftLogo(item.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                      picked ? "border-amber-400 bg-amber-400/10" : "border-[#242d40] bg-[#111622] hover:border-white/30"
                    } ${canEquip ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
                  >
                    <AdminAvatar3D userId="BP001" role="admin" size="md" logoId={item.id} />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{item.name}</div>
                      <div className="text-[10px] font-mono text-amber-300">
                        {canEquip ? (picked ? "Selected" : "Select Logo") : "Admin Only"}
                      </div>
                    </div>
                  </button>
                );
              })
            : banners.map((item) => {
                const picked = item.id === draftBanner;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!canEquip}
                    onClick={() => canEquip && setDraftBanner(item.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      picked ? "border-emerald-400 bg-emerald-400/10" : "border-[#242d40] bg-[#111622] hover:border-white/30"
                    } ${canEquip ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
                  >
                    <div
                      className="mb-2 flex h-12 items-center justify-between rounded-lg border border-white/15 px-3"
                      style={{ background: item.bannerBg, boxShadow: item.bannerGlow }}
                    >
                      <span className="truncate text-[11px] font-semibold text-white">
                        {username || "Admin"}
                      </span>
                      <span className="text-[10px] font-mono text-amber-200">{item.category}</span>
                    </div>
                    <div className="truncate text-xs font-semibold text-white">{item.name}</div>
                    <div className="text-[10px] font-mono text-emerald-300">
                      {canEquip ? (picked ? "Selected" : "Select Banner") : "Admin Only"}
                    </div>
                  </button>
                );
              })}
        </div>

        {/* Bottom action bar with Cancel + Apply & Close */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#090d18] px-5 py-3">
          <span className="text-[11px] text-slate-400">
            {canEquip ? "Select logo & banner, then click Apply." : "View-only mode for non-admin accounts."}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 px-3.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canEquip}
              onClick={() => {
                if (!canEquip) return;
                writeAdminCosmeticSelection(draftLogo, draftBanner);
                onApply(draftLogo, draftBanner);
                onClose();
              }}
              className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              Apply & Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
