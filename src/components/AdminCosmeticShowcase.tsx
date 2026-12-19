"use client";

import React from "react";
import {
  ADMIN_COSMETICS,
  AdminCosmeticId,
  getAdminCosmetic,
  isAdminCosmeticOwner,
} from "@/lib/adminCosmetics";

interface Props {
  targetUserId: string;
  targetRole?: string;
  viewerUserId?: string;
  viewerRole?: string;
  selectedId: AdminCosmeticId;
  onSelect?: (id: AdminCosmeticId) => void;
  showPicker?: boolean;
}

export function AdminCosmeticShowcase({
  targetUserId,
  targetRole,
  viewerUserId,
  viewerRole,
  selectedId,
  onSelect,
  showPicker = false,
}: Props) {
  const targetIsAdmin = isAdminCosmeticOwner(targetUserId, targetRole);
  const viewerIsAdmin = isAdminCosmeticOwner(viewerUserId, viewerRole);

  if (!targetIsAdmin) return null;

  const active = getAdminCosmetic(selectedId);

  return (
    <div className="space-y-3">
      <div
        className="relative overflow-hidden rounded-2xl p-4 border transition-all"
        style={{
          background: active.bannerGradient,
          borderColor: active.bannerBorder,
          boxShadow: active.bannerGlow,
        }}
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
          viewBox="0 0 600 160"
          preserveAspectRatio="none"
        >
          <circle cx="510" cy="24" r="95" fill={active.accentHex} />
          <path
            d="M0 135 Q170 65 340 120 T600 75"
            fill="none"
            stroke={active.accentHex}
            strokeWidth="2"
          />
        </svg>

        <div className="relative flex items-center gap-3.5">
          <div
            className={`h-14 w-14 shrink-0 rounded-2xl flex items-center justify-center text-slate-950 font-black text-lg ${active.avatarRing}`}
            style={{ background: active.avatarBg }}
          >
            BP
          </div>
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-black/40 text-amber-200 border border-white/15">
              <span>{active.tag}</span>
              <span>•</span>
              <span>{active.name}</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-200/90">
              Exclusive Admin collection — visible across BharatPips, locked to Root Admin.
            </p>
          </div>
        </div>
      </div>

      {showPicker && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {ADMIN_COSMETICS.map((item) => {
            const isActive = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!viewerIsAdmin}
                onClick={() => viewerIsAdmin && onSelect?.(item.id)}
                className={`text-left rounded-xl p-3 border transition ${
                  isActive ? "border-amber-400 bg-white/10" : "border-[#242d40] bg-[#111622]"
                } ${viewerIsAdmin ? "cursor-pointer hover:border-amber-300" : "opacity-65 cursor-not-allowed"}`}
              >
                <div
                  className="h-8 w-full rounded-lg mb-2 border border-white/10"
                  style={{ background: item.bannerGradient }}
                />
                <div className="text-xs font-semibold text-white">{item.name}</div>
                <div className="text-[10px] font-mono text-amber-300 mt-0.5">
                  {viewerIsAdmin ? (isActive ? "Equipped" : "Equip") : "Admin Only"}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
