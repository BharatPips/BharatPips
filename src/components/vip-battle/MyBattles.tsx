"use client";

import type { VipBattleRow, VipParticipantRow } from "./types";
import { BattleCard } from "./BattleCard";

interface Props {
  battles: VipBattleRow[];
  myParticipations: VipParticipantRow[];
  onSelect: (b: VipBattleRow) => void;
  onEnterRoom: (b: VipBattleRow, p: VipParticipantRow) => void;
}

export function MyBattles({ battles, myParticipations, onSelect, onEnterRoom }: Props) {
  const mineIds = new Set(myParticipations.map((p) => p.battle_id));
  const mine = battles.filter((b) => mineIds.has(b.id));
  const pMap = new Map(myParticipations.map((p) => [p.battle_id, p]));

  return (
    <div className="space-y-2.5">
      {mine.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-xs text-slate-400">
          Aapne abhi koi battle join nahi kiya. Lobby se join karo ya passcode se.
        </div>
      ) : (
        mine.map((b) => (
          <BattleCard
            key={b.id}
            battle={b}
            isAdmin={false}
            myParticipant={pMap.get(b.id) || null}
            onSelect={onSelect}
            onJoin={() => {}}
            onEnterRoom={onEnterRoom}
            onLifecycle={() => {}}
          />
        ))
      )}
    </div>
  );
}
