import React from "react";
import {
  Activity,
  BarChart2,
  CandlestickChart,
  Compass,
  Crosshair,
  Flame,
  Layers,
  Monitor,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

export interface TraderAvatarOption {
  id: string;
  label: string;
  tag: string;
  ringClass: string;
  bgClass: string;
  renderArt: (sizeClass?: string) => React.ReactNode;
}

function EmblemFrame({
  ringClass,
  bgClass,
  sizeClass = "w-10 h-10",
  children,
}: {
  ringClass: string;
  bgClass: string;
  sizeClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${sizeClass} rounded-xl border ${ringClass} bg-gradient-to-br ${bgClass} flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]`}
    >
      {children}
    </div>
  );
}

export const TRADER_AVATARS: TraderAvatarOption[] = [
  {
    id: "logo-candles",
    label: "Candlestick",
    tag: "OHLC",
    ringClass: "border-emerald-400/50",
    bgClass: "from-emerald-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-emerald-400/40" bgClass="from-emerald-500/25 to-slate-950" sizeClass={s}>
        <CandlestickChart className="w-5 h-5 text-emerald-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-trend",
    label: "Bull Trend",
    tag: "Momentum",
    ringClass: "border-teal-400/50",
    bgClass: "from-teal-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-teal-400/40" bgClass="from-teal-500/25 to-slate-950" sizeClass={s}>
        <TrendingUp className="w-5 h-5 text-teal-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-terminal",
    label: "Trading Desk",
    tag: "Terminal",
    ringClass: "border-sky-400/50",
    bgClass: "from-sky-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-sky-400/40" bgClass="from-sky-500/25 to-slate-950" sizeClass={s}>
        <Monitor className="w-5 h-5 text-sky-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-pulse",
    label: "Volatility",
    tag: "ATR Flow",
    ringClass: "border-violet-400/50",
    bgClass: "from-violet-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-violet-400/40" bgClass="from-violet-500/25 to-slate-950" sizeClass={s}>
        <Activity className="w-5 h-5 text-violet-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-shield",
    label: "Risk Shield",
    tag: "Stop Loss",
    ringClass: "border-amber-400/50",
    bgClass: "from-amber-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-amber-400/40" bgClass="from-amber-500/25 to-slate-950" sizeClass={s}>
        <ShieldCheck className="w-5 h-5 text-amber-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-sniper",
    label: "Pip Sniper",
    tag: "Precision",
    ringClass: "border-cyan-400/50",
    bgClass: "from-cyan-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-cyan-400/40" bgClass="from-cyan-500/25 to-slate-950" sizeClass={s}>
        <Crosshair className="w-5 h-5 text-cyan-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-depth",
    label: "Order Book",
    tag: "Liquidity",
    ringClass: "border-indigo-400/50",
    bgClass: "from-indigo-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-indigo-400/40" bgClass="from-indigo-500/25 to-slate-950" sizeClass={s}>
        <Layers className="w-5 h-5 text-indigo-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-volume",
    label: "Volume Bars",
    tag: "Sessions",
    ringClass: "border-emerald-400/50",
    bgClass: "from-emerald-500/20 via-slate-900 to-zinc-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-emerald-400/40" bgClass="from-emerald-500/25 to-zinc-950" sizeClass={s}>
        <BarChart2 className="w-5 h-5 text-emerald-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-compass",
    label: "Market Compass",
    tag: "Direction",
    ringClass: "border-blue-400/50",
    bgClass: "from-blue-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-blue-400/40" bgClass="from-blue-500/25 to-slate-950" sizeClass={s}>
        <Compass className="w-5 h-5 text-blue-300" />
      </EmblemFrame>
    ),
  },
  {
    id: "logo-streak",
    label: "Hot Streak",
    tag: "Arena",
    ringClass: "border-orange-400/50",
    bgClass: "from-orange-500/20 via-slate-900 to-slate-950",
    renderArt: (s) => (
      <EmblemFrame ringClass="border-orange-400/40" bgClass="from-orange-500/25 to-slate-950" sizeClass={s}>
        <Flame className="w-5 h-5 text-orange-300" />
      </EmblemFrame>
    ),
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
  const artClass = size === "sm" ? "w-8 h-8" : size === "lg" ? "w-14 h-14" : "w-10 h-10";

  return (
    <div
      className={`${boxClass} shrink-0 border ${av.ringClass} bg-gradient-to-br ${av.bgClass} flex items-center justify-center overflow-hidden shadow-inner`}
    >
      {av.renderArt(artClass)}
    </div>
  );
}
