"use client";

import React, { useEffect, useState } from "react";
import {
  ADMIN_COSMETICS,
  ADMIN_COSMETIC_EVENT,
  AdminCosmeticItem,
  getAdminCosmetic,
  isAdminCosmeticOwner,
  readAdminCosmeticId,
  writeAdminCosmeticId,
} from "@/lib/adminCosmetics";

function Glyph3D({ item }: { item: AdminCosmeticItem }) {
  const stroke = item.accentHex;
  const stroke2 = item.secondaryHex;

  return (
    <svg viewBox="0 0 64 64" className="h-9 w-9 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
      {item.glyph === "crown" && (
        <>
          <polygon points="10,46 16,20 32,34 48,20 54,46" fill="#090d16" stroke={stroke} strokeWidth="3" />
          <circle cx="32" cy="16" r="5" fill={stroke2} />
        </>
      )}
      {item.glyph === "orbit" && (
        <>
          <circle cx="32" cy="32" r="12" fill="#090d16" stroke={stroke} strokeWidth="3" />
          <ellipse cx="32" cy="32" rx="24" ry="9" fill="none" stroke={stroke2} strokeWidth="2.4" transform="rotate(-24 32 32)" />
        </>
      )}
      {item.glyph === "prism" && (
        <>
          <polygon points="32,8 54,24 46,54 18,54 10,24" fill="#090d16" stroke={stroke} strokeWidth="3" />
          <line x1="32" y1="8" x2="32" y2="54" stroke={stroke2} strokeWidth="2.2" />
        </>
      )}
      {item.glyph === "shield" && (
        <>
          <path d="M32 9 L52 17 V32 C52 45 43 53 32 57 C21 53 12 45 12 32 V17 Z" fill="#090d16" stroke={stroke} strokeWidth="3" />
          <circle cx="32" cy="32" r="7" fill={stroke2} />
        </>
      )}
      {item.glyph === "nova" && (
        <>
          <polygon points="32,7 39,25 57,32 39,39 32,57 25,39 7,32 25,25" fill="#090d16" stroke={stroke} strokeWidth="3" />
        </>
      )}
      {item.glyph === "core" && (
        <>
          <rect x="15" y="15" width="34" height="34" rx="9" fill="#090d16" stroke={stroke} strokeWidth="3" />
          <rect x="24" y="24" width="16" height="16" rx="4" fill={stroke2} />
        </>
      )}
    </svg>
  );
}

export function AdminAvatar3D({
  userId,
  role,
  size = "md",
  cosmeticId,
}: {
  userId?: string | null;
  role?: string | null;
  size?: "sm" | "md" | "lg";
  cosmeticId?: string | null;
}) {
  const [activeId, setActiveId] = useState<string>(() => cosmeticId || readAdminCosmeticId());

  useEffect(() => {
    if (cosmeticId) {
      setActiveId(cosmeticId);
      return;
    }
    const sync = () => setActiveId(readAdminCosmeticId());
    sync();
    window.addEventListener(ADMIN_COSMETIC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ADMIN_COSMETIC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [cosmeticId]);

  if (!isAdminCosmeticOwner(userId, role)) return null;

  const item = getAdminCosmetic(activeId);
  const dims =
    size === "sm"
      ? "h-10 w-10 rounded-xl scale-75"
      : size === "lg"
      ? "h-16 w-16 rounded-2xl"
      : "h-14 w-14 rounded-2xl";

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden transition-transform duration-500 hover:[transform:rotateY(18deg)_rotateX(-12deg)_scale(1.06)] ${dims} ${item.avatarRing}`}
      style={{
        background: item.avatarBg,
        perspective: "600px",
      }}
      title={`${item.name} (Admin Exclusive)`}
    >
      <Glyph3D item={item} />
    </div>
  );
}

export function AdminVaultModal({
  open,
  onClose,
  viewerUserId,
  viewerRole,
  selectedId,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  viewerUserId?: string | null;
  viewerRole?: string | null;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [category, setCategory] = useState<string>("All");
  if (!open) return null;

  const canEquip = isAdminCosmeticOwner(viewerUserId, viewerRole);
  const categories = ["All", "Galaxy", "Emerald", "Obsidian", "Solar", "Cyber", "Royal"];
  const items =
    category === "All"
      ? ADMIN_COSMETICS
      : ADMIN_COSMETICS.filter((c) => c.category === category);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-amber-400/40 bg-[#0d1220] p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h3 className="text-base font-bold text-amber-300">Admin 3D Logo & Banner Vault</h3>
            <p className="text-xs text-slate-400">
              36 exclusive styles — visible to everyone when inspecting Admin, equippable only by Root Admin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-3 py-1 text-xs text-slate-200 hover:bg-white/10"
          >
            Close
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                category === cat
                  ? "bg-amber-400 text-slate-950"
                  : "bg-[#151d30] text-slate-300 hover:bg-[#1e2942]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {items.map((item) => {
            const equipped = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!canEquip}
                onClick={() => {
                  if (!canEquip) return;
                  writeAdminCosmeticId(item.id);
                  onSelect(item.id);
                }}
                className={`group rounded-xl border p-3 text-left transition ${
                  equipped
                    ? "border-amber-400 bg-amber-400/10"
                    : "border-[#242d40] bg-[#111622] hover:border-white/30"
                } ${canEquip ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
              >
                <div
                  className="mb-2.5 flex h-12 items-center justify-between rounded-lg border border-white/10 px-2.5"
                  style={{ background: item.bannerBg }}
                >
                  <span className="text-[10px] font-mono uppercase text-slate-200">{item.category}</span>
                  <div className="scale-75 origin-right">
                    <AdminAvatar3D userId="BP001" role="admin" size="sm" cosmeticId={item.id} />
                  </div>
                </div>
                <div className="text-xs font-semibold text-white">{item.name}</div>
                <div className="mt-0.5 text-[10px] font-mono text-amber-300">
                  {canEquip ? (equipped ? "Equipped" : "Equip") : "Admin Only"}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
