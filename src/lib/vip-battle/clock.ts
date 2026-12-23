import { BattleRecord, SETTLEMENT_LOCK_SECONDS } from './types';

export interface BattleClockState {
  remainingSec: number;
  lockRemainingSec: number;
  isLocking: boolean;
  isEnded: boolean;
  formatted: string;
}

export function formatHms(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function computeBattleClock(
  battle: BattleRecord | null | undefined,
  nowMs: number,
  serverOffsetMs = 0
): BattleClockState {
  if (!battle) {
    return { remainingSec: 0, lockRemainingSec: 0, isLocking: false, isEnded: false, formatted: '00:00:00' };
  }

  const syncedNow = nowMs + serverOffsetMs;
  const status = String(battle.status ?? 'LOBBY').toUpperCase();

  if (status === 'ENDED' || Boolean(battle.settled_at)) {
    return { remainingSec: 0, lockRemainingSec: 0, isLocking: false, isEnded: true, formatted: '00:00:00' };
  }

  if (status === 'PAUSED') {
    const pausedSec = Math.max(
      0,
      Number(battle.paused_remaining_sec ?? battle.remaining_seconds ?? battle.duration_seconds ?? battle.duration_sec ?? 0)
    );
    return { remainingSec: pausedSec, lockRemainingSec: 0, isLocking: false, isEnded: false, formatted: formatHms(pausedSec) };
  }

  const endsMs = battle.ends_at ? Date.parse(String(battle.ends_at)) : 0;
  const lockMs = battle.lock_ends_at ? Date.parse(String(battle.lock_ends_at)) : 0;

  if (status === 'LOCKING' || (lockMs > 0 && syncedNow < lockMs && endsMs > 0 && syncedNow >= endsMs)) {
    const lockRem = lockMs > 0 ? Math.max(0, Math.ceil((lockMs - syncedNow) / 1000)) : SETTLEMENT_LOCK_SECONDS;
    return { remainingSec: 0, lockRemainingSec: lockRem, isLocking: true, isEnded: false, formatted: '00:00:00' };
  }

  if (endsMs > 0) {
    const rem = Math.max(0, Math.floor((endsMs - syncedNow) / 1000));
    if (rem === 0 && status === 'LIVE') {
      return { remainingSec: 0, lockRemainingSec: SETTLEMENT_LOCK_SECONDS, isLocking: true, isEnded: false, formatted: '00:00:00' };
    }
    return { remainingSec: rem, lockRemainingSec: 0, isLocking: false, isEnded: false, formatted: formatHms(rem) };
  }

  const fallback = Math.max(0, Number(battle.remaining_seconds ?? battle.duration_seconds ?? battle.duration_sec ?? 0));
  return { remainingSec: fallback, lockRemainingSec: 0, isLocking: false, isEnded: false, formatted: formatHms(fallback) };
}
