"use client";

import React, { useEffect, useState } from "react";
import {
  ADMIN_COSMETIC_EVENT,
  ADMIN_LOGOS,
  AdminLogoItem,
  getAdminLogo,
  isAdminCosmeticOwner,
  readAdminLogoId,
  writeAdminLogoId,
} from "@/lib/adminCosmetics";

function CrestSvg({ item }: { item: AdminLogoItem }) {
  return (
    <svg viewBox="0 0 64 64" className="h-8 w-8">
      <circle
        cx="32"
        cy="32"
        r="27"
        fill="none"
        stroke={item.primary}
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeDasharray="6 5"
        className="origin-center animate-[spin_18s_linear_infinite]"
      />
      {item.glyph === "crown" && (
        <path
          d="M14 43 L19 23 L32 33 L45 23 L50 43 Z M16 48 H48"
          fill="none"
          stroke={item.secondary}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}
      {item.glyph === "shield" && (
        <path
          d="M32 13 L47 19 V32 C47 42 40 49 32 52 C24 49 17 42 17 32 V19 Z"
          fill="none"
          stroke={item.secondary}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      )}
      {item.glyph === "prism" && (
        <polygon
          points="32,14 48,32 32,50 16,32"
          fill="none"
          stroke={item.secondary}
          strokeWidth="2.6"
        />
      )}
      {item.glyph === "orbit" && (
        <>
          <circle cx="32" cy="32" r="8" fill={item.secondary} />
          <ellipse
            cx="32"
            cy="32"
            rx="20"
            ry="8"
            fill="none"
            stroke={item.primary}
            strokeWidth="2"
            transform="rotate(-28 32 32)"
          />
        </>
      )}
      {item.glyph === "nova" && (
        <path
          d="M32 13 L37 27 L51 32 L37 37 L32 51 L27 37 L13 32 L27 27 Z"
          fill="none"
          stroke={item.secondary}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}
      {item.glyph === "core" && (
        <rect
          x="20"
          y="20"
          width="24"
          height="24"
          rx="6"
          fill="none"
          stroke={item.secondary}
          strokeWidth="2.6"
          transform="rotate(45 32 32)"
        />
      )}
    </svg>
  );
}

export function AdminAvatar3D({
  userId,
  role,
  logoId,
  size = "md",
}: {
  userId?: string | null;
  role?: string | null;
  logoId?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const [activeId, setActiveId] = useState<string>(() => logoId || readAdminLogoId());
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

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
    size === "sm" ? "h-9 w-9 rounded-xl" : size === "lg" ? "h-14 w-14 rounded-2xl" : "h-12 w-12 rounded-xl";

  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setTilt({
          x: ((e.clientY - r.top) / r.height - 0.5) * -18,
          y: ((e.clientX - r.left) / r.width - 0.5) * 18,
        });
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      title={`${item.name} • Admin Exclusive`}
      className={`relative flex shrink-0 items-center justify-center border transition-transform duration-200 ${dims}`}
      style={{
        background: item.bg,
        borderColor: item.border,
        boxShadow: item.glow,
        transform: `perspective(500px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
      }}
    >
      <CrestSvg item={item} />
    </div>
  );
}

export function AdminLogoSectionPicker({
  viewerUserId,
  viewerRole,
  selectedId,
  onSelect,
}: {
  viewerUserId?: string | null;
  viewerRole?: string | null;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  if (!isAdminCosmeticOwner(viewerUserId, viewerRole)) return null;

  return (
    <div className="mt-3 rounded-xl border border-amber-400/25 bg-[#0c1019] p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
          Admin Exclusive Logos
        </span>
        <span className="text-[10px] text-slate-400">Visible to all • Admin only</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {ADMIN_LOGOS.map((item) => {
          const active = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                writeAdminLogoId(item.id);
                onSelect(item.id);
              }}
              className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                active
                  ? "border-amber-400 bg-amber-400/10"
                  : "border-[#242d40] bg-[#111622] hover:border-white/25"
              }`}
            >
              <AdminAvatar3D userId="BP001" role="admin" logoId={item.id} size="sm" />
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold text-white">{item.name}</div>
                <div className="text-[10px] font-mono text-amber-300">
                  {active ? "Equipped" : item.tier}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
