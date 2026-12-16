import React from "react";

export interface TraderAvatarOption {
  id: string;
  label: string;
  ageBand: string;
  ringClass: string;
  bgClass: string;
  renderArt: (sizeClass?: string) => React.ReactNode;
}

function HumanTraderSvg({
  sizeClass = "w-10 h-10",
  skin = "#E6B89C",
  hair = "#1E293B",
  shirt = "#10B981",
  accent = "#34D399",
  variant = 1,
}: {
  sizeClass?: string;
  skin?: string;
  hair?: string;
  shirt?: string;
  accent?: string;
  variant?: number;
}) {
  return (
    <svg viewBox="0 0 64 64" className={`${sizeClass} shrink-0`} fill="none">
      {/* Subtle trading grid lines */}
      <path d="M8 46 L22 36 L34 41 L54 24" stroke={accent} strokeOpacity="0.28" strokeWidth="2" strokeLinecap="round" />

      {/* Shoulders / Jacket */}
      <path
        d="M12 58 C13 47 21 42 32 42 C43 42 51 47 52 58"
        fill={shirt}
        fillOpacity="0.9"
      />

      {/* Neck */}
      <rect x="28" y="36" width="8" height="8" rx="3" fill={skin} />

      {/* Head */}
      <circle cx="32" cy="27" r="11" fill={skin} />

      {/* Hair / Age / Style variations (16 to 50) */}
      {variant === 1 && (
        <path d="M21 25 C21 15 43 15 43 25 C40 20 24 20 21 25 Z" fill={hair} />
      )}
      {variant === 2 && (
        <>
          <path d="M20 24 C22 14 42 14 44 24 L42 20 L22 20 Z" fill={hair} />
          <path d="M23 17 L41 17" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {variant === 3 && (
        <>
          <path d="M21 26 C21 14 43 14 43 26 C39 19 25 19 21 26 Z" fill={hair} />
          <path d="M19 26 H22 M42 26 H45" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {variant === 4 && (
        <path d="M21 25 C22 14 42 14 43 25 C38 18 28 19 21 25 Z" fill={hair} />
      )}
      {variant === 5 && (
        <>
          <path d="M21 24 C22 15 42 15 43 24 Z" fill={hair} />
          <rect x="23" y="24" width="7" height="5" rx="1.5" stroke="#F8FAFC" strokeWidth="1.5" />
          <rect x="34" y="24" width="7" height="5" rx="1.5" stroke="#F8FAFC" strokeWidth="1.5" />
          <line x1="30" y1="26.5" x2="34" y2="26.5" stroke="#F8FAFC" strokeWidth="1.5" />
        </>
      )}
      {variant === 6 && (
        <>
          <path d="M21 25 C22 14 42 14 43 25 Z" fill={hair} />
          <path d="M24 26 H30 M34 26 H40" stroke="#E2E8F0" strokeWidth="1.6" />
        </>
      )}
      {variant === 7 && (
        <>
          <path d="M21 24 C23 15 41 15 43 24 Z" fill={hair} />
          <path d="M24 33 C27 37 37 37 40 33" stroke={hair} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {variant === 8 && (
        <>
          <path d="M22 21 C24 15 40 15 42 21" stroke={hair} strokeWidth="3" strokeLinecap="round" />
          <path d="M25 34 C28 38 36 38 39 34" stroke={hair} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {variant === 9 && (
        <>
          <path d="M23 20 C25 15 39 15 41 20" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="24" y="25" width="6" height="4.5" rx="1.5" stroke="#CBD5E1" strokeWidth="1.4" />
          <rect x="34" y="25" width="6" height="4.5" rx="1.5" stroke="#CBD5E1" strokeWidth="1.4" />
        </>
      )}
      {variant === 10 && (
        <>
          <path d="M23 19 C26 15 38 15 41 19" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M25 34 C28 38 36 38 39 34" stroke="#CBD5E1" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}

      {/* Eyes & Expression */}
      <circle cx="27.5" cy="27.5" r="1.3" fill="#0F172A" />
      <circle cx="36.5" cy="27.5" r="1.3" fill="#0F172A" />
      <path d="M29.5 32.5 Q32 34 34.5 32.5" stroke="#0F172A" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export const TRADER_AVATARS: TraderAvatarOption[] = [
  {
    id: "rookie-17",
    label: "Rookie Spark",
    ageBand: "17y",
    ringClass: "border-emerald-400/50",
    bgClass: "from-emerald-500/20 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#E8BC9E" hair="#1E293B" shirt="#10B981" accent="#34D399" variant={1} />,
  },
  {
    id: "scalper-20",
    label: "Campus Scalper",
    ageBand: "20y",
    ringClass: "border-cyan-400/50",
    bgClass: "from-cyan-500/20 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#DFA989" hair="#0F172A" shirt="#06B6D4" accent="#22D3EE" variant={2} />,
  },
  {
    id: "quant-23",
    label: "Night Quant",
    ageBand: "23y",
    ringClass: "border-indigo-400/50",
    bgClass: "from-indigo-500/20 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#E6B89C" hair="#111827" shirt="#6366F1" accent="#818CF8" variant={3} />,
  },
  {
    id: "hunter-26",
    label: "Trend Hunter",
    ageBand: "26y",
    ringClass: "border-amber-400/50",
    bgClass: "from-amber-500/20 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#D89F7E" hair="#1F2937" shirt="#F59E0B" accent="#FBBF24" variant={4} />,
  },
  {
    id: "guard-29",
    label: "Risk Guard",
    ageBand: "29y",
    ringClass: "border-teal-400/50",
    bgClass: "from-teal-500/20 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#E6B89C" hair="#1E293B" shirt="#14B8A6" accent="#2DD4BF" variant={5} />,
  },
  {
    id: "price-33",
    label: "Price Action",
    ageBand: "33y",
    ringClass: "border-sky-400/50",
    bgClass: "from-sky-500/20 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#D49A79" hair="#18181B" shirt="#0EA5E9" accent="#38BDF8" variant={6} />,
  },
  {
    id: "swing-37",
    label: "Swing Pro",
    ageBand: "37y",
    ringClass: "border-violet-400/50",
    bgClass: "from-violet-500/20 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#DFAA8B" hair="#27272A" shirt="#8B5CF6" accent="#A78BFA" variant={7} />,
  },
  {
    id: "desk-41",
    label: "Desk Trader",
    ageBand: "41y",
    ringClass: "border-emerald-400/50",
    bgClass: "from-emerald-500/20 to-zinc-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#CF9473" hair="#334155" shirt="#059669" accent="#34D399" variant={8} />,
  },
  {
    id: "mentor-45",
    label: "Calm Mentor",
    ageBand: "45y",
    ringClass: "border-amber-400/50",
    bgClass: "from-amber-500/20 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#E3B396" hair="#475569" shirt="#D97706" accent="#FBBF24" variant={9} />,
  },
  {
    id: "capital-50",
    label: "Senior Capital",
    ageBand: "50y",
    ringClass: "border-slate-400/50",
    bgClass: "from-slate-500/25 to-slate-950",
    renderArt: (s) => <HumanTraderSvg sizeClass={s} skin="#D49B7A" hair="#64748B" shirt="#475569" accent="#94A3B8" variant={10} />,
  },
];

export function getTraderAvatar(avatarId?: string): TraderAvatarOption {
  return TRADER_AVATARS.find((a) => a.id === avatarId) || TRADER_AVATARS[0];
}

export function TraderAvatarBadge({
  avatarId,
  size = "md",
}: {
  avatarId?: string;
  size?: "sm" | "md" | "lg";
}) {
  const av = getTraderAvatar(avatarId);
  const boxClass =
    size === "sm"
      ? "w-9 h-9 rounded-xl"
      : size === "lg"
      ? "w-16 h-16 rounded-2xl"
      : "w-12 h-12 rounded-xl";
  const artClass = size === "sm" ? "w-8 h-8" : size === "lg" ? "w-14 h-14" : "w-11 h-11";

  return (
    <div
      className={`${boxClass} shrink-0 border ${av.ringClass} bg-gradient-to-br ${av.bgClass} flex items-center justify-center overflow-hidden shadow-inner`}
    >
      {av.renderArt(artClass)}
    </div>
  );
}
