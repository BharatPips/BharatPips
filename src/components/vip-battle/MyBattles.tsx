"use client";

import type { VipBattleRow, VipParticipantRow } from "./types";
import { BattleCard } from "./BattleCard";

interface Props {
  battles: VipBattleRow[];
  participants: VipParticipantRow[];
  userId: string;
  onSelect: (b: VipBattleRow) => void;
}

export function MyBattles({ battles, participants, userId, onSelect }: Props) {
  const myBattleIds = new Set(participants.filter((p) => p.user_id === userId).map((p) => p.battle_id));
  const mine = battles.filter((b) => myBattleIds.has(b.id));

  return (
    <div className="space-y-2.5">
      {mine.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-xs text-slate-400">
          Aapne abhi koi battle join nahi kiya. Lobby se join karo ya passcode se.
        </div>
      ) : (
        mine.map((b) => (
          <BattleCard key={b.id} battle={b} isAdmin={false} onSelect={onSelect} onJoin={() => {}} onLifecycle={() => {}} />
        ))
      )}
    </div>
  );
}
