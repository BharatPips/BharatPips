export type TradingStyleKey = "scalper" | "day" | "swing" | "position";

export interface TradingStyleOption {
  key: TradingStyleKey;
  label: string;
  desc: string;
  color: string;
  emoji: string;
}

export const TRADING_STYLES: TradingStyleOption[] = [
  { key: "scalper", label: "Scalper", desc: "Quick trades, seconds to minutes", color: "#10B981", emoji: "⚡" },
  { key: "day", label: "Day Trader", desc: "Intraday positions, closed same day", color: "#3B82F6", emoji: "📊" },
  { key: "swing", label: "Swing Trader", desc: "Multi-day holds, bigger moves", color: "#8B5CF6", emoji: "🌊" },
  { key: "position", label: "Position Trader", desc: "Long-term, weeks to months", color: "#F59E0B", emoji: "🏔️" },
];

export const STYLE_LABEL_MAP: Record<string, string> = {
  scalper: "Scalper",
  day: "Day Trader",
  swing: "Swing Trader",
  position: "Position Trader",
  "day trader": "Day Trader",
  "swing trader": "Swing Trader",
  "position trader": "Position Trader",
};

export function normalizeStyleKey(raw?: string | null): TradingStyleKey {
  const v = String(raw || "").trim().toLowerCase();
  if (v === "scalper") return "scalper";
  if (v === "swing" || v === "swing trader") return "swing";
  if (v === "position" || v === "position trader") return "position";
  return "day";
}

export function styleLabel(raw?: string | null): string {
  const k = normalizeStyleKey(raw);
  return TRADING_STYLES.find((s) => s.key === k)?.label || "Day Trader";
}
