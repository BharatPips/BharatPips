"use client";

import type { VipBattleRow, VipParticipantRow, VipJoinRequestRow } from "./types";
import { BattleCard } from "./BattleCard";

interface Props {
  battles: VipBattleRow[];
  isAdmin: boolean;
  myParticipations: VipParticipantRow[];
  myJoinRequests?: VipJoinRequestRow[];
  userTab: "LIVE" | "ENDED";
  onUserTab: (t: "LIVE" | "ENDED") => void;
  onSelect: (b: VipBattleRow) => void;
  onJoin: (b: VipBattleRow) => void;
  onEnterRoom: (b: VipBattleRow, p: VipParticipantRow) => void;
  onSpectate?: (b: VipBattleRow) => void;
  onLifecycle: (b: VipBattleRow, action: "START" | "PAUSE" | "RESUME" | "END" | "ARCHIVE" | "CANCEL" | "DELETE") => void;
  busy?: boolean;
}

export function BattleLobby({ battles, isAdmin, myParticipations, myJoinRequests = [], userTab, onUserTab, onSelect, onJoin, onEnterRoom, onSpectate, onLifecycle, busy }: Props) {
  const live = battles.filter((b) => b.status !== "ENDED" && b.status !== "ARCHIVED" && b.status !== "CANCELLED");
  const ended = battles.filter((b) => b.status === "ENDED" || b.status === "ARCHIVED");
  const visible = isAdmin ? battles : userTab === "LIVE" ? live : ended;

  const pMap = new Map(myParticipations.map((p) => [p.battle_id, p]));
  const rMap = new Map<string, VipJoinRequestRow>();
  for (const r of myJoinRequests) {
    if (r.status === "PENDING") rMap.set(r.battle_id, r);
  }

  return (
    <div className="space-y-3">
      {!isAdmin && (
        <div className="flex gap-2">
          <button type="button" onClick={() => onUserTab("LIVE")} className={`vip-tab ${userTab === "LIVE" ? "vip-tab-active" : "vip-tab-idle"} rounded-xl px-3 py-1.5 text-xs`}>
            Available / Live ({live.length})
          </button>
          <button type="button" onClick={() => onUserTab("ENDED")} className={`vip-tab ${userTab === "ENDED" ? "vip-tab-active" : "vip-tab-idle"} rounded-xl px-3 py-1.5 text-xs`}>
            Ended ({ended.length})
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-xs text-slate-400">No battles in this view.</div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((b) => (
            <BattleCard
              key={b.id}
              battle={b}
              isAdmin={isAdmin}
              myParticipant={pMap.get(b.id) || null}
              myRequest={rMap.get(b.id) || null}
              onSelect={onSelect}
              onJoin={onJoin}
              onEnterRoom={onEnterRoom}
              onSpectate={onSpectate}
              onLifecycle={onLifecycle}
              busy={busy}
            />
          ))}
        </div>
      )}
    </div>
  );
}
