import React from "react";
import {
  Activity,
  Anchor,
  Award,
  BarChart2,
  Bolt,
  Briefcase,
  Compass,
  Cpu,
  Crosshair,
  Crown,
  Diamond,
  Eye,
  Feather,
  Flame,
  Gauge,
  Gem,
  Globe,
  Hexagon,
  Layers,
  LineChart,
  Mountain,
  Navigation,
  Orbit,
  Radar,
  Rocket,
  Scale,
  Shield,
  Sparkles,
  Star,
  Sun,
  Swords,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Umbrella,
  Zap,
  Aperture,
  Atom,
  Binary,
} from "lucide-react";

export interface TraderAvatarOption {
  id: string;
  label: string;
  ringClass: string;
  bgClass: string;
  iconColor: string;
  renderIcon: (className?: string) => React.ReactNode;
}

export const TRADER_AVATARS: TraderAvatarOption[] = [
  { id: "bull-crest", label: "Bull Crest", ringClass: "border-emerald-400/50", bgClass: "from-emerald-500/25 to-teal-950", iconColor: "text-emerald-300", renderIcon: (c = "w-6 h-6") => <TrendingUp className={c} /> },
  { id: "bear-claw", label: "Bear Claw", ringClass: "border-rose-400/50", bgClass: "from-rose-500/25 to-slate-950", iconColor: "text-rose-300", renderIcon: (c = "w-6 h-6") => <TrendingDown className={c} /> },
  { id: "pip-sniper", label: "Pip Sniper", ringClass: "border-cyan-400/50", bgClass: "from-cyan-500/25 to-slate-950", iconColor: "text-cyan-300", renderIcon: (c = "w-6 h-6") => <Crosshair className={c} /> },
  { id: "apex-crown", label: "Apex Crown", ringClass: "border-amber-400/60", bgClass: "from-amber-500/30 to-yellow-950", iconColor: "text-amber-300", renderIcon: (c = "w-6 h-6") => <Crown className={c} /> },
  { id: "risk-shield", label: "Risk Shield", ringClass: "border-indigo-400/50", bgClass: "from-indigo-500/25 to-slate-950", iconColor: "text-indigo-300", renderIcon: (c = "w-6 h-6") => <Shield className={c} /> },
  { id: "candle-master", label: "Candle Pro", ringClass: "border-emerald-400/50", bgClass: "from-emerald-500/20 to-slate-900", iconColor: "text-emerald-300", renderIcon: (c = "w-6 h-6") => <BarChart2 className={c} /> },
  { id: "scalp-bolt", label: "Scalp Bolt", ringClass: "border-yellow-400/50", bgClass: "from-yellow-500/25 to-slate-950", iconColor: "text-yellow-300", renderIcon: (c = "w-6 h-6") => <Zap className={c} /> },
  { id: "arena-blades", label: "Arena Blades", ringClass: "border-rose-400/50", bgClass: "from-rose-500/25 to-indigo-950", iconColor: "text-rose-300", renderIcon: (c = "w-6 h-6") => <Swords className={c} /> },
  { id: "target-lock", label: "Target Lock", ringClass: "border-emerald-400/50", bgClass: "from-emerald-500/25 to-slate-950", iconColor: "text-emerald-300", renderIcon: (c = "w-6 h-6") => <Target className={c} /> },
  { id: "diamond-hand", label: "Diamond Hand", ringClass: "border-sky-400/50", bgClass: "from-sky-500/25 to-slate-950", iconColor: "text-sky-300", renderIcon: (c = "w-6 h-6") => <Diamond className={c} /> },
  { id: "alpha-rocket", label: "Alpha Rocket", ringClass: "border-orange-400/50", bgClass: "from-orange-500/25 to-slate-950", iconColor: "text-orange-300", renderIcon: (c = "w-6 h-6") => <Rocket className={c} /> },
  { id: "chart-pulse", label: "Chart Pulse", ringClass: "border-teal-400/50", bgClass: "from-teal-500/25 to-slate-950", iconColor: "text-teal-300", renderIcon: (c = "w-6 h-6") => <Activity className={c} /> },
  { id: "quant-cpu", label: "Quant Core", ringClass: "border-violet-400/50", bgClass: "from-violet-500/25 to-slate-950", iconColor: "text-violet-300", renderIcon: (c = "w-6 h-6") => <Cpu className={c} /> },
  { id: "market-radar", label: "Market Radar", ringClass: "border-emerald-400/50", bgClass: "from-emerald-500/25 to-cyan-950", iconColor: "text-emerald-300", renderIcon: (c = "w-6 h-6") => <Radar className={c} /> },
  { id: "champion-cup", label: "Champion Cup", ringClass: "border-amber-400/50", bgClass: "from-amber-500/25 to-slate-950", iconColor: "text-amber-300", renderIcon: (c = "w-6 h-6") => <Trophy className={c} /> },
  { id: "flame-streak", label: "Flame Streak", ringClass: "border-orange-400/50", bgClass: "from-orange-500/25 to-rose-950", iconColor: "text-orange-300", renderIcon: (c = "w-6 h-6") => <Flame className={c} /> },
  { id: "swing-compass", label: "Swing Compass", ringClass: "border-blue-400/50", bgClass: "from-blue-500/25 to-slate-950", iconColor: "text-blue-300", renderIcon: (c = "w-6 h-6") => <Compass className={c} /> },
  { id: "hawk-eye", label: "Hawk Eye", ringClass: "border-amber-400/50", bgClass: "from-amber-500/20 to-slate-950", iconColor: "text-amber-300", renderIcon: (c = "w-6 h-6") => <Eye className={c} /> },
  { id: "apex-summit", label: "Apex Summit", ringClass: "border-emerald-400/50", bgClass: "from-emerald-500/20 to-indigo-950", iconColor: "text-emerald-300", renderIcon: (c = "w-6 h-6") => <Mountain className={c} /> },
  { id: "matrix-node", label: "Matrix Node", ringClass: "border-purple-400/50", bgClass: "from-purple-500/25 to-slate-950", iconColor: "text-purple-300", renderIcon: (c = "w-6 h-6") => <Hexagon className={c} /> },
  { id: "global-fx", label: "Global FX", ringClass: "border-cyan-400/50", bgClass: "from-cyan-500/20 to-blue-950", iconColor: "text-cyan-300", renderIcon: (c = "w-6 h-6") => <Globe className={c} /> },
  { id: "risk-balance", label: "Risk Balance", ringClass: "border-emerald-400/50", bgClass: "from-emerald-500/20 to-slate-950", iconColor: "text-emerald-300", renderIcon: (c = "w-6 h-6") => <Scale className={c} /> },
  { id: "orbit-trader", label: "Orbit Trader", ringClass: "border-indigo-400/50", bgClass: "from-indigo-500/25 to-purple-950", iconColor: "text-indigo-300", renderIcon: (c = "w-6 h-6") => <Orbit className={c} /> },
  { id: "emerald-gem", label: "Emerald Gem", ringClass: "border-emerald-400/60", bgClass: "from-emerald-500/30 to-slate-950", iconColor: "text-emerald-200", renderIcon: (c = "w-6 h-6") => <Gem className={c} /> },
  { id: "trend-line", label: "Trend Line", ringClass: "border-lime-400/50", bgClass: "from-lime-500/25 to-slate-950", iconColor: "text-lime-300", renderIcon: (c = "w-6 h-6") => <LineChart className={c} /> },
  { id: "star-rank", label: "Star Rank", ringClass: "border-amber-400/50", bgClass: "from-amber-500/25 to-indigo-950", iconColor: "text-amber-300", renderIcon: (c = "w-6 h-6") => <Star className={c} /> },
  { id: "aperture-pro", label: "Aperture Pro", ringClass: "border-pink-400/50", bgClass: "from-pink-500/25 to-slate-950", iconColor: "text-pink-300", renderIcon: (c = "w-6 h-6") => <Aperture className={c} /> },
  { id: "atom-scalp", label: "Atom Scalp", ringClass: "border-cyan-400/50", bgClass: "from-cyan-500/25 to-indigo-950", iconColor: "text-cyan-300", renderIcon: (c = "w-6 h-6") => <Atom className={c} /> },
  { id: "binary-algo", label: "Binary Algo", ringClass: "border-emerald-400/50", bgClass: "from-emerald-500/20 to-zinc-950", iconColor: "text-emerald-300", renderIcon: (c = "w-6 h-6") => <Binary className={c} /> },
  { id: "capital-anchor", label: "Capital Anchor", ringClass: "border-blue-400/50", bgClass: "from-blue-500/20 to-slate-950", iconColor: "text-blue-300", renderIcon: (c = "w-6 h-6") => <Anchor className={c} /> },
  { id: "medal-honor", label: "Honor Crest", ringClass: "border-amber-400/50", bgClass: "from-amber-500/20 to-rose-950", iconColor: "text-amber-300", renderIcon: (c = "w-6 h-6") => <Award className={c} /> },
  { id: "thunder-pip", label: "Thunder Pip", ringClass: "border-violet-400/50", bgClass: "from-violet-500/25 to-indigo-950", iconColor: "text-violet-300", renderIcon: (c = "w-6 h-6") => <Bolt className={c} /> },
  { id: "desk-pro", label: "Desk Pro", ringClass: "border-slate-400/50", bgClass: "from-slate-500/25 to-slate-950", iconColor: "text-slate-200", renderIcon: (c = "w-6 h-6") => <Briefcase className={c} /> },
  { id: "light-wing", label: "Light Wing", ringClass: "border-sky-400/50", bgClass: "from-sky-500/20 to-indigo-950", iconColor: "text-sky-300", renderIcon: (c = "w-6 h-6") => <Feather className={c} /> },
  { id: "speed-gauge", label: "Speed Gauge", ringClass: "border-rose-400/50", bgClass: "from-rose-500/20 to-slate-950", iconColor: "text-rose-300", renderIcon: (c = "w-6 h-6") => <Gauge className={c} /> },
  { id: "order-stack", label: "Order Stack", ringClass: "border-indigo-400/50", bgClass: "from-indigo-500/20 to-slate-950", iconColor: "text-indigo-300", renderIcon: (c = "w-6 h-6") => <Layers className={c} /> },
  { id: "vector-north", label: "Vector North", ringClass: "border-emerald-400/50", bgClass: "from-emerald-500/25 to-blue-950", iconColor: "text-emerald-300", renderIcon: (c = "w-6 h-6") => <Navigation className={c} /> },
  { id: "alpha-spark", label: "Alpha Spark", ringClass: "border-amber-400/50", bgClass: "from-amber-500/25 to-purple-950", iconColor: "text-amber-300", renderIcon: (c = "w-6 h-6") => <Sparkles className={c} /> },
  { id: "solar-bull", label: "Solar Bull", ringClass: "border-yellow-400/50", bgClass: "from-yellow-500/25 to-orange-950", iconColor: "text-yellow-300", renderIcon: (c = "w-6 h-6") => <Sun className={c} /> },
  { id: "hedge-guard", label: "Hedge Guard", ringClass: "border-teal-400/50", bgClass: "from-teal-500/25 to-emerald-950", iconColor: "text-teal-300", renderIcon: (c = "w-6 h-6") => <Umbrella className={c} /> },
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
  const iconClass = size === "sm" ? "w-4 h-4" : size === "lg" ? "w-8 h-8" : "w-6 h-6";

  return (
    <div
      className={`${boxClass} shrink-0 border ${av.ringClass} bg-gradient-to-br ${av.bgClass} flex items-center justify-center shadow-inner`}
    >
      <span className={av.iconColor}>{av.renderIcon(iconClass)}</span>
    </div>
  );
}
