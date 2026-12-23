export interface RankInput {
  userId: string;
  handle: string;
  equityInr: number;
  startingCapitalInr: number;
  status: "ACTIVE" | "BREACHED" | "ELIMINATED";
  breachedAtMs?: number | null;
  maxDrawdownPct?: number;
  qualifiedAtMs?: number;
  slStrikes?: number;
}

export function sortRankBoard(rows: RankInput[]) {
  return [...rows]
    .sort((a, b) => {
      const aOut = a.status !== "ACTIVE";
      const bOut = b.status !== "ACTIVE";
      if (aOut !== bOut) return aOut ? 1 : -1;
      if (aOut && bOut) {
        const aTime = a.breachedAtMs ?? 0;
        const bTime = b.breachedAtMs ?? 0;
        if (aTime !== bTime) return bTime - aTime;
        return b.equityInr - a.equityInr;
      }
      if (b.equityInr !== a.equityInr) return b.equityInr - a.equityInr;
      const aDd = a.maxDrawdownPct ?? Number.POSITIVE_INFINITY;
      const bDd = b.maxDrawdownPct ?? Number.POSITIVE_INFINITY;
      if (aDd !== bDd) return aDd - bDd;
      return (a.qualifiedAtMs ?? 0) - (b.qualifiedAtMs ?? 0);
    })
    .map((row, idx) => ({
      rank: idx + 1,
      handle: row.handle,
      equityInr: row.equityInr,
      returnPct: row.startingCapitalInr > 0
        ? Number((((row.equityInr - row.startingCapitalInr) / row.startingCapitalInr) * 100).toFixed(2))
        : 0,
      status: row.status,
      slStrikes: row.slStrikes ?? 0,
      breachedAtMs: row.breachedAtMs ?? null,
    }));
}

export function detectRivalry(swapCount: number, gapPct: number, thresholdSwaps = 3, maxGapPct = 1.5) {
  return swapCount >= thresholdSwaps && Math.abs(gapPct) <= maxGapPct
    ? { active: true, label: "Neck and neck!" }
    : { active: false, label: null };
}