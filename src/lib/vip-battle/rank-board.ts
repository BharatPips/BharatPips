export interface RankableParticipant {
  userId: string;
  displayName: string;
  role: 'TRADER' | 'SPECTATOR';
  balanceInr: number;
  equityInr: number;
  breached: boolean;
  breachedAt?: string | null;
}

export interface RankedParticipant extends RankableParticipant {
  rank: number;
  previousRank?: number;
  rankDelta?: number;
}

function toEpochMs(iso?: string | null): number {
  if (!iso) return Number.MAX_SAFE_INTEGER;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
}

export function computeRankBoard(
  participants: RankableParticipant[],
  previousRanks?: Map<string, number>
): RankedParticipant[] {
  const traders = participants.filter((p) => p.role === 'TRADER');

  const active = traders
    .filter((p) => !p.breached)
    .sort((a, b) => {
      if (b.equityInr !== a.equityInr) return b.equityInr - a.equityInr;
      if (b.balanceInr !== a.balanceInr) return b.balanceInr - a.balanceInr;
      return a.userId.localeCompare(b.userId);
    });

  // Breached always below active; tie-break by breached_at ASC (earlier breach lower), then balance DESC
  const breached = traders
    .filter((p) => p.breached)
    .sort((a, b) => {
      const ta = toEpochMs(a.breachedAt);
      const tb = toEpochMs(b.breachedAt);
      if (ta !== tb) return ta - tb;
      if (b.balanceInr !== a.balanceInr) return b.balanceInr - a.balanceInr;
      return a.userId.localeCompare(b.userId);
    });

  return [...active, ...breached].map((p, idx) => {
    const rank = idx + 1;
    const previousRank = previousRanks?.get(p.userId);
    const rankDelta = typeof previousRank === 'number' ? previousRank - rank : 0;
    return { ...p, rank, previousRank, rankDelta };
  });
}