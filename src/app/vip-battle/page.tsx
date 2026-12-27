"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import {
  vipFetch,
  getVipAuth,
  type VipBattleRow,
  type VipParticipantRow,
  type VipJoinRequestRow,
} from "@/components/vip-battle/types";
import { BattleLobby } from "@/components/vip-battle/BattleLobby";
import { MyBattles } from "@/components/vip-battle/MyBattles";
import { JoinByPasscode } from "@/components/vip-battle/JoinByPasscode";
import { Leaderboard } from "@/components/vip-battle/Leaderboard";
import { CreateBattleForm } from "@/components/vip-battle/CreateBattleForm";
import { PendingRequests } from "@/components/vip-battle/PendingRequests";
import { JoinModal } from "@/components/vip-battle/JoinModal";
import { BattleDetailModal } from "@/components/vip-battle/BattleDetailModal";
import { RotatePassPanel } from "@/components/vip-battle/RotatePassPanel";
import { BattleRoom } from "@/components/vip-battle/BattleRoom";
import { SpectatorRankBoard } from "@/components/vip-battle/SpectatorRankBoard";
import { UserProfileModal } from "@/components/vip-battle/UserProfileModal";
import { ToastHost, toast } from "@/components/vip-battle/Toast";

type UserTab = "LOBBY" | "MY" | "PASSCODE" | "LEADERBOARD";
type AdminTab = "CREATE" | "PENDING" | "LIFECYCLE" | "HISTORY" | "ROTATE";

interface Props {
  currentUserId?: string;
  currentUserEmail?: string;
}

export default function VipBattlePage({ currentUserId, currentUserEmail }: Props) {
  const [auth, setAuth] = useState({ userId: currentUserId || "", email: currentUserEmail || "", isAdmin: false, token: "" });
  const [battles, setBattles] = useState<VipBattleRow[]>([]);
  const [myParticipations, setMyParticipations] = useState<VipParticipantRow[]>([]);
  const [myJoinRequests, setMyJoinRequests] = useState<VipJoinRequestRow[]>([]);
  const [requests, setRequests] = useState<VipJoinRequestRow[]>([]);
  const [userTab, setUserTab] = useState<UserTab>("LOBBY");
  const [adminTab, setAdminTab] = useState<AdminTab>("CREATE");
  const [userBattleTab, setUserBattleTab] = useState<"LIVE" | "ENDED">("LIVE");
  const [selectedBattle, setSelectedBattle] = useState<VipBattleRow | null>(null);
  const [activeRoom, setActiveRoom] = useState<{ battle: VipBattleRow; participant: VipParticipantRow } | null>(null);
  const [spectatorBattle, setSpectatorBattle] = useState<VipBattleRow | null>(null);
  const [joinTarget, setJoinTarget] = useState<VipBattleRow | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [selectedAdminBattle, setSelectedAdminBattle] = useState<string>("");
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const a = await getVipAuth(currentUserId, currentUserEmail);
      const finalUid = a.userId || currentUserId || "";
      const finalEmail = a.email || currentUserEmail || "";
      const isAdmin = isVipOwnerAdmin(finalUid, finalEmail);
      setAuth({ ...a, userId: finalUid, email: finalEmail, isAdmin });
    })();
  }, [currentUserId, currentUserEmail]);

  const autoEndRef = useRef<Set<string>>(new Set());

  const loadAll = useCallback(async () => {
    const bRes = await vipFetch<{ battles: VipBattleRow[]; myParticipations?: VipParticipantRow[]; myJoinRequests?: VipJoinRequestRow[] }>("/api/vip-battle");
    if (bRes.ok && bRes.data?.battles) {
      setBattles(bRes.data.battles);
      for (const b of bRes.data.battles) {
        if (b.status === "LIVE" && b.ends_at && new Date(b.ends_at).getTime() <= Date.now() && !autoEndRef.current.has(b.id)) {
          autoEndRef.current.add(b.id);
          try {
            await vipFetch(`/api/vip-battle/${b.id}`, { method: "PATCH", body: { action: "END" } });
            await vipFetch(`/api/vip-battle/${b.id}/snapshot`, { method: "POST" });
            toast(`🏁 Battle ended: ${b.title} — results locked`, "success");
          } catch {}
        }
      }
    }
    if (bRes.ok && Array.isArray(bRes.data?.myParticipations)) setMyParticipations(bRes.data.myParticipations);
    if (bRes.ok && Array.isArray(bRes.data?.myJoinRequests)) setMyJoinRequests(bRes.data.myJoinRequests);
  }, [auth.isAdmin]);

  useEffect(() => {
    loadAll();
    const t = setInterval(loadAll, 1000);
    return () => clearInterval(t);
  }, [loadAll]);

  useEffect(() => {
    if (!auth.isAdmin) return;
    (async () => {
      const all: VipJoinRequestRow[] = [];
      for (const b of battles) {
        const r = await vipFetch<{ requests: VipJoinRequestRow[] }>(`/api/vip-battle/${b.id}/requests`);
        if (r.ok && r.data?.requests) all.push(...r.data.requests);
      }
      setRequests(all);
    })();
  }, [battles, auth.isAdmin]);

  async function handleCreate(input: any) {
    setBusy(true);
    setStatusMsg(null);
    try {
      const r = await vipFetch<{ battle: VipBattleRow }>("/api/vip-battle", { method: "POST", body: input });
      if (!r.ok) { setStatusMsg(r.error || "Create failed"); return; }
      setStatusMsg("Battle created.");
      await loadAll();
      setAdminTab("LIFECYCLE");
    } finally { setBusy(false); }
  }

  async function handleLifecycle(b: VipBattleRow, action: "START" | "PAUSE" | "RESUME" | "END" | "ARCHIVE" | "CANCEL" | "DELETE") {
    setBusy(true);
    try {
      const r = await vipFetch(`/api/vip-battle/${b.id}`, { method: "PATCH", body: { action } });
      setStatusMsg(r.ok ? `${action} done.` : (r.error || "Failed"));
      await loadAll();
    } finally { setBusy(false); }
  }

  async function handleJoinSubmit(target: VipBattleRow, input: { userId?: string; nickname: string; passcode: string }) {
    setJoinBusy(true);
    try {
      const r = await vipFetch<{ status?: string; role?: string; participant?: VipParticipantRow }>(`/api/vip-battle/${target.id}/join`, { method: "POST", body: { ...input, userId: input.userId || auth.userId } });
      if (!r.ok) { setStatusMsg(r.error || "Join failed"); return; }
      const data = r.data;
      setStatusMsg(`Join: ${data?.status || "ok"}${data?.role ? ` as ${data.role}` : ""}`);
      setJoinTarget(null);
      await loadAll();
      if (data?.status === "JOINED" && data.participant) {
        setActiveRoom({ battle: target, participant: data.participant });
      }
    } finally { setJoinBusy(false); }
  }

  async function handleJoinByPasscode(battleId: string, nickname: string, passcode: string, uid?: string) {
    const b = battles.find((x) => x.id === battleId);
    if (!b) return;
    await handleJoinSubmit(b, { userId: uid, nickname, passcode });
  }

  async function handleReview(requestId: string, decision: "APPROVED" | "REJECTED") {
    setBusy(true);
    try {
      const req = requests.find((r) => r.id === requestId);
      if (!req) return;
      const r = await vipFetch(`/api/vip-battle/${req.battle_id}/requests`, { method: "POST", body: { requestId, decision } });
      setStatusMsg(r.ok ? `Request ${decision}` : (r.error || "Failed"));
      await loadAll();
    } finally { setBusy(false); }
  }

  async function handleRotatePass(battleId: string, traderPass: string, spectatorPass: string) {
    setBusy(true);
    try {
      const r = await vipFetch(`/api/vip-battle/${battleId}/rotate-pass`, { method: "POST", body: { trader_pass: traderPass, spectator_pass: spectatorPass } });
      setStatusMsg(r.ok ? "Passcodes rotated" : (r.error || "Failed"));
    } finally { setBusy(false); }
  }

  const myParticipantFor = (battleId: string) => myParticipations.find((p) => p.battle_id === battleId) || null;

  function openBattleOrRoom(b: VipBattleRow) {
    const p = myParticipantFor(b.id);
    if (p) setActiveRoom({ battle: b, participant: p });
    else setSelectedBattle(b);
  }

  // Direct admin spectator view (no join needed)
  if (spectatorBattle) {
    const liveSpecBattle = battles.find((x) => x.id === spectatorBattle.id) || spectatorBattle;
    return (
      <div className="vip-terminal-bg space-y-4 rounded-3xl border border-amber-500/20 p-5 text-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setSpectatorBattle(null)} className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300">Back to Admin</button>
            <span className="font-bold text-white">{spectatorBattle.title}</span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-amber-300">{spectatorBattle.status}</span>
            <span className="rounded-full bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] text-sky-300">ADMIN SPECTATOR</span>
          </div>
          <div className="text-xs text-slate-400">
            <span className="font-mono text-amber-300">{auth.userId}</span>
          </div>
        </div>
        <SpectatorRankBoard battle={liveSpecBattle} userId={auth.userId} nickname={auth.userId} onUserClick={(id) => setProfileUserId(id)}
          isAdmin={auth.isAdmin} />
      </div>
    );
  }

  if (activeRoom) {
    const liveRoomBattle = battles.find((x) => x.id === activeRoom.battle.id) || activeRoom.battle;
    const liveParticipant =
      myParticipations.find((p) => p.battle_id === activeRoom.battle.id && p.user_id === activeRoom.participant.user_id) ||
      activeRoom.participant;
    return (
      <div className="vip-terminal-bg space-y-4 rounded-3xl border border-amber-500/20 p-5 text-slate-200">
        <BattleRoom
          battle={liveRoomBattle}
          participant={liveParticipant}
          onBack={() => setActiveRoom(null)}
          onBreach={() => { void loadAll(); }}
          onUserClick={(id) => setProfileUserId(id)}
          isAdmin={auth.isAdmin}
        />
        {profileUserId && <UserProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />}
        <ToastHost />
      </div>
    );
  }

  return (
    <div className="vip-terminal-bg space-y-4 rounded-3xl border border-amber-500/20 p-5 text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="vip-gold-text text-2xl font-black tracking-tight">VIP Battles</h1>
          <p className="text-xs text-slate-400">{auth.isAdmin ? "Admin command deck" : "Lobby, My Battles, Passcode, Leaderboard"}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-slate-900 px-2 py-1 font-mono text-[11px] text-amber-300">{auth.userId || (auth.isAdmin ? "BP001" : "GUEST")}</span>
          {auth.isAdmin && <span className="rounded-lg bg-amber-400 px-2 py-1 text-[11px] font-bold text-slate-950">ADMIN</span>}
        </div>
      </div>

      {statusMsg && <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">{statusMsg}</div>}

      {!auth.isAdmin && (
        <div className="flex flex-wrap gap-2">
          {(["LOBBY", "MY", "PASSCODE", "LEADERBOARD"] as UserTab[]).map((t) => (
            <button key={t} type="button" onClick={() => setUserTab(t)} className={`vip-tab ${userTab === t ? "vip-tab-active" : "vip-tab-idle"} rounded-xl px-3.5 py-1.5 text-xs transition-all`}>
              {t === "LOBBY" ? "Lobby" : t === "MY" ? "My Battles" : t === "PASSCODE" ? "Join by Passcode" : "Leaderboard"}
            </button>
          ))}
        </div>
      )}

      {auth.isAdmin && (
        <div className="flex flex-wrap gap-2">
          {(["CREATE", "PENDING", "LIFECYCLE", "HISTORY", "ROTATE"] as AdminTab[]).map((t) => (
            <button key={t} type="button" onClick={() => setAdminTab(t)} className={`vip-tab ${adminTab === t ? "vip-tab-active" : "vip-tab-idle"} rounded-xl px-3.5 py-1.5 text-xs transition-all`}>
              {t === "CREATE" ? "Create Battle" : t === "PENDING" ? "Pending Requests" : t === "LIFECYCLE" ? "Lifecycle" : t === "HISTORY" ? "History" : "Rotate Pass"}
            </button>
          ))}
        </div>
      )}

      {!auth.isAdmin && (
        <>
          {userTab === "LOBBY" && (
            <BattleLobby
              battles={battles}
              isAdmin={false}
              myParticipations={myParticipations}
              myJoinRequests={myJoinRequests}
              userTab={userBattleTab}
              onUserTab={setUserBattleTab}
              onSelect={openBattleOrRoom}
              onJoin={setJoinTarget}
              onEnterRoom={(b, p) => setActiveRoom({ battle: b, participant: p })}
              onLifecycle={() => {}}
              busy={busy}
            />
          )}
          {userTab === "MY" && (
            <MyBattles
              battles={battles}
              myParticipations={myParticipations}
onSelect={openBattleOrRoom}
              onEnterRoom={(b, p) => setActiveRoom({ battle: b, participant: p })}
            />
          )}
          {userTab === "PASSCODE" && (
            <JoinByPasscode battles={battles} userId={auth.userId} defaultNickname={auth.userId} onSubmit={(battleId, nickname, passcode, uid) => handleJoinByPasscode(battleId, nickname, passcode, uid)} busy={busy} />
          )}
          {userTab === "LEADERBOARD" && <Leaderboard battles={battles} />}
        </>
      )}

      {auth.isAdmin && (
        <>
          {adminTab === "CREATE" && <CreateBattleForm busy={busy} onCreate={handleCreate} />}
          {adminTab === "PENDING" && <PendingRequests requests={requests} onReview={handleReview} busy={busy} />}
          {adminTab === "LIFECYCLE" && (
            <BattleLobby
              battles={battles}
              isAdmin={true}
              myParticipations={myParticipations}
              myJoinRequests={myJoinRequests}
              userTab="LIVE"
              onUserTab={() => {}}
              onSelect={setSelectedBattle}
              onJoin={setJoinTarget}
              onEnterRoom={(b, p) => setActiveRoom({ battle: b, participant: p })}
              onSpectate={(b) => setSpectatorBattle(b)}
              onLifecycle={handleLifecycle}
              busy={busy}
            />
          )}
          {adminTab === "HISTORY" && (
            <div className="space-y-3">
              {battles.filter((b) => b.status === "ENDED" || b.status === "ARCHIVED").length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-xs text-slate-400">Koi ended battle nahi.</div>
              ) : (
                battles.filter((b) => b.status === "ENDED" || b.status === "ARCHIVED").map((b) => (
                  <div key={b.id} className="rounded-2xl border border-slate-800 bg-[#0d1320] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-white">{b.title}</div>
                      <div className="text-slate-400">{b.status} | post-end: {b.post_end_visibility}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
          {adminTab === "ROTATE" && (
            <div className="space-y-2">
              <select value={selectedAdminBattle} onChange={(e) => setSelectedAdminBattle(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white">
                <option value="">-- Battle select karo --</option>
                {battles.map((b) => <option key={b.id} value={b.id}>{b.title} ({b.status})</option>)}
              </select>
              {selectedAdminBattle && (() => {
                const b = battles.find((x) => x.id === selectedAdminBattle);
                if (!b) return null;
                return <RotatePassPanel battleId={b.id} battleTitle={b.title} onRotate={handleRotatePass} busy={busy} />;
              })()}
            </div>
          )}
        </>
      )}

      {joinTarget && (
        <JoinModal
          battleTitle={joinTarget.title}
          userId={auth.userId}
          defaultNickname={auth.userId}
          onSubmit={(input) => handleJoinSubmit(joinTarget, input)}
          onClose={() => setJoinTarget(null)}
          busy={joinBusy}
        />
      )}

      {selectedBattle && (
        <BattleDetailModal battle={selectedBattle} onClose={() => setSelectedBattle(null)} isAdmin={auth.isAdmin} />
      )}
      {profileUserId && <UserProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />}
        <ToastHost />
    </div>
  );
}






