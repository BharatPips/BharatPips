import React from "react";

export interface TraderAvatarOption {
  id: string;
  label: string;
  tag: string;
  ringClass: string;
  bgClass: string;
  renderArt: (sizeClass?: string) => React.ReactNode;
}

interface AvatarDef {
  id: string;
  label: string;
  tag: string;
  code: string;
  gradient: string;
  ring: string;
}

const AVATAR_DEFS: AvatarDef[] = [
  { id: "bull", label: "Bull", tag: "BU", code: "B", gradient: "from-emerald-400 via-emerald-500 to-emerald-700", ring: "border-emerald-300/60" },
  { id: "apex", label: "Alpha", tag: "AL", code: "A", gradient: "from-amber-300 via-amber-400 to-amber-600", ring: "border-amber-200/60" },
  { id: "titan", label: "Titan", tag: "TI", code: "T", gradient: "from-blue-400 via-blue-500 to-blue-700", ring: "border-blue-300/60" },
  { id: "nova", label: "Nova", tag: "NO", code: "N", gradient: "from-violet-400 via-violet-500 to-violet-700", ring: "border-violet-300/60" },
  { id: "flux", label: "Flux", tag: "FL", code: "F", gradient: "from-cyan-400 via-cyan-500 to-cyan-700", ring: "border-cyan-300/60" },
  { id: "risk", label: "Risk", tag: "RI", code: "R", gradient: "from-rose-400 via-rose-500 to-rose-700", ring: "border-rose-300/60" },
  { id: "core", label: "Core", tag: "CO", code: "C", gradient: "from-indigo-400 via-indigo-500 to-indigo-700", ring: "border-indigo-300/60" },
  { id: "vault", label: "Vault", tag: "VA", code: "V", gradient: "from-slate-500 via-slate-600 to-slate-800", ring: "border-slate-400/60" },
  { id: "gold", label: "Gold", tag: "GO", code: "G", gradient: "from-yellow-400 via-yellow-500 to-orange-600", ring: "border-yellow-300/60" },
  { id: "king", label: "King", tag: "KI", code: "K", gradient: "from-pink-400 via-rose-500 to-rose-700", ring: "border-pink-300/60" },
];

export const TRADER_AVATARS: TraderAvatarOption[] = AVATAR_DEFS.map((def) => ({
  id: def.id,
  label: def.label,
  tag: def.tag,
  ringClass: def.ring,
  bgClass: def.gradient,
  renderArt: (sizeClass = "w-10 h-10") => {
    const m = sizeClass.match(/w-(\d+)/);
    const px = m ? parseInt(m[1], 10) * 4 : 40;
    const fontSize = Math.round(px * 0.48);
    return (
      <div
        className={`${sizeClass} relative rounded-full bg-gradient-to-br ${def.gradient} border-2 ${def.ring} flex items-center justify-center font-black text-white shadow-lg overflow-hidden`}
      >
        <div
          className="absolute left-0 right-0 top-0 bg-gradient-to-b from-white/25 to-transparent"
          style={{ height: "50%" }}
        />
        <span className="relative leading-none" style={{ fontSize }}>
          {def.code}
        </span>
      </div>
    );
  },
}));

export function getTraderAvatar(avatarId?: string): TraderAvatarOption {
  let found = TRADER_AVATARS.find((a) => a.id === avatarId);
  if (found) return found;
  if (avatarId && avatarId.startsWith("logo-")) {
    const stripped = avatarId.replace("logo-", "");
    found = TRADER_AVATARS.find((a) => a.id === stripped);
    if (found) return found;
  }
  return TRADER_AVATARS[0];
}

export function TraderAvatarBadge({
  avatarId,
  size = "md",
}: {
  avatarId?: string;
  size?: "sm" | "md" | "lg";
}) {
  const av = getTraderAvatar(avatarId);
  const sizeClass = size === "sm" ? "w-9 h-9" : size === "lg" ? "w-16 h-16" : "w-12 h-12";
  return <>{av.renderArt(sizeClass)}</>;
}
