"use client";

interface Props {
  size?: number;
  showWordmark?: boolean;
}

export function BrandLogo({ size = 38, showWordmark = true }: Props) {
  const fs = Math.round(size * 0.44);
  const dotSize = Math.max(4, Math.round(size * 0.13));
  const dotOffset = Math.max(3, Math.round(size * 0.09));

  return (
    <div className="flex items-center gap-2.5 select-none" style={{ height: size }}>
      <div
        style={{ width: size, height: size }}
        className="relative rounded-xl overflow-hidden flex-shrink-0 shadow-lg shadow-emerald-500/25"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-400 via-emerald-500 to-emerald-700" />
        <div
          className="absolute left-0 right-0 top-0 bg-gradient-to-b from-white/30 to-transparent"
          style={{ height: "50%" }}
        />
        <div className="absolute inset-0 rounded-xl border border-emerald-300/30" />
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            style={{ fontSize: fs, lineHeight: 1 }}
            className="font-black text-slate-950 tracking-tighter"
          >
            BP
          </span>
        </div>
        <div
          className="absolute rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]"
          style={{ width: dotSize, height: dotSize, top: dotOffset, right: dotOffset }}
        />
      </div>

      {showWordmark && (
        <div className="flex flex-col justify-center leading-none min-w-0">
          <span
            style={{ fontSize: Math.round(size * 0.42) }}
            className="font-black text-white tracking-tight"
          >
            BharatPips
          </span>
          <span
            style={{ fontSize: Math.max(9, Math.round(size * 0.19)) }}
            className="font-bold tracking-[0.18em] uppercase text-emerald-400 mt-0.5"
          >
            Trading Arena
          </span>
        </div>
      )}
    </div>
  );
}
