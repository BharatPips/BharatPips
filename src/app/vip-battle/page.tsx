"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { ParticipantsPanel } from "@/components/vip-battle/ParticipantsPanel";
import { ChatPanel } from "@/components/vip-battle/ChatPanel";
import { RotatePassPanel } from "@/components/vip-battle/RotatePassPanel";

type UserTab = "LOBBY" | "MY" | "PASSCODE" | "LEADERBOARD";
type AdminTab = "CREATE" | "PENDING" | "LIFECYCLE" | "HISTORY" | "ROTATE";

interface Props {
  currentUserId?: string;
  currentUserEmail?: string;
}

export default function VipBattlePage({ currentUserId, currentUserEmail }: Props) {
  const [auth, setAuth] = useState({ userId: currentUserId || "", email: currentUserEmail || "", isAdmin: false, token: "" });
  const [battles, setBattles] = useState<VipBattleRow[]>([]);
  const [participants, setParticipants] = useState<VipParticipantRow[]>([]);
  const [requests, setRequests] = useState<VipJoinRequestRow[]>([]);
  const [userTab, setUserTab] = useState<UserTab>("LOBBY");
  const [adminTab, setAdminTab] = useState<AdminTab>("CREATE");
  const [userBattleTab, setUserBattleTab] = useState<"LIVE" | "ENDED">("LIVE");
  const [selectedBattle, setSelectedBattle] = useState<VipBattleRow | null>(null);
  const [joinTarget, setJoinTarget] = useState<VipBattleRow | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedAdminBattle, setSelectedAdminBattle] = useState<string>("");

  // Load auth
  useEffect(() => {
    (async () => {
      const a = await getVipAuth();
      const isAdmin = isVipOwnerAdmin(a.userId, a.email);
      setAuth({ ...a, isAdmin });
    })();
  }, []);

  const loadAll = useCallback(async () => {
    const bRes = await vipFetch<{ battles: VipBattleRow[] }>("/api/vip-battle");
    if (bRes.ok && bRes.data?.battles) setBattles(bRes.data.battles);

    if (auth.userId) {
      const mineRes = await vipFetch<{ battles: VipBattleRow[] }>("/api/vip-battle");
      // participants fetch per battle handled below
    }
  }, [auth.userId]);

  // Load battles every 0.5 sec (polling fallback; realtime ready)
  useEffect(() => {
    loadAll();
    const t = setInterval(loadAll, 500);
    return () => clearInterval(t);
  }, [loadAll]);

  // Load participants for selected admin battle
  useEffect(() => {
    if (!selectedAdminBattle) { setParticipants([]); return; }
    vipFetch<{ participants: VipParticipantRow[] }>(`/api/vip-battle/${selectedAdminBattle}/participants`)
      .then((r) => setParticipants(r.data?.participants || []));
  }, [selectedAdminBattle, refreshTick]);

  // Load pending requests for admin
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

  async function handleCreate(input: Parameters<typeof CreateBattleForm>[0]["onCreate"] extends (i: infer I) => void ? I : never) {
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
      setRefreshTick((t) => t + 1);
    } finally { setBusy(false); }
  }

  async function handleJoinSubmit(target: VipBattleRow, input: { nickname: string; passcode: string }) {
    setJoinBusy(true);
    try {
      const r = await vipFetch(`/api/vip-battle/${target.id}/join`, { method: "POST", body: input });
      if (!r.ok) { setStatusMsg(r.error || "Join failed"); return; }
      const data = r.data as { status?: string; role?: string };
      setStatusMsg(`Join: ${data?.status || "ok"}${data?.role ? ` as ${data.role}` : ""}`);
      setJoinTarget(null);
      await loadAll();
    } finally { setJoinBusy(false); }
  }

  async function handleJoinByPasscode(battleId: string, nickname: string, passcode: string) {
    const b = battles.find((x) => x.id === battleId);
    if (!b) return;
    await handleJoinSubmit(b, { nickname, passcode });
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

  async function handleKick(battleId: string, userId: string) {
    setBusy(true);
    try {
      const r = await vipFetch(`/api/vip-battle/${battleId}/participants`, { method: "DELETE", body: { userId } });
      setStatusMsg(r.ok ? `Kicked ${userId}` : (r.error || "Failed"));
      setRefreshTick((t) => t + 1);
    } finally { setBusy(false); }
  }

  async function handleRotatePass(battleId: string, traderPass: string, spectatorPass: string) {
    setBusy(true);
    try {
      const r = await vipFetch(`/api/vip-battle/${battleId}/rotate-pass`, { method: "POST", body: { trader_pass: traderPass, spectator_pass: spectatorPass } });
      setStatusMsg(r.ok ? "Passcodes rotated" : (r.error || "Failed"));
    } finally { setBusy(false); }
  }

  const myParticipations = useMemo(() => participants.filter((p) => p.user_id === auth.userId), [participants, auth.userId]);

  return (
    <div className="space-y-4 rounded-3xl border border-slate-800 bg-[#080c14] p-5 text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-white">VIP Battles</h1>
          <p className="text-xs text-slate-400">
            {auth.isAdmin ? "Admin command deck" : "Lobby, My Battles, Passcode, Leaderboard"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-slate-900 px-2 py-1 font-mono text-[11px] text-amber-300">
            {auth.userId || "GUEST"}
          </span>
          {auth.isAdmin && (
            <span className="rounded-lg bg-amber-400 px-2 py-1 text-[11px] font-bold text-slate-950">ADMIN</span>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          {statusMsg}
        </div>
      )}

      {/* User tabs */}
      {!auth.isAdmin && (
        <div className="flex flex-wrap gap-2">
          {(["LOBBY", "MY", "PASSCODE", "LEADERBOARD"] as UserTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setUserTab(t)}
              className={userTab === t ? "rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950" : "rounded-xl bg-slate-900 px-3 py-1.5 text-xs text-slate-300"}
            >
              {t === "LOBBY" ? "Lobby" : t === "MY" ? "My Battles" : t === "PASSCODE" ? "Join by Passcode" : "Leaderboard"}
            </button>
          ))}
        </div>
      )}

      {/* Admin tabs */}
      {auth.isAdmin && (
        <div className="flex flex-wrap gap-2">
          {(["CREATE", "PENDING", "LIFECYCLE", "HISTORY", "ROTATE"] as AdminTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setAdminTab(t)}
              className={adminTab === t ? "rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950" : "rounded-xl bg-slate-900 px-3 py-1.5 text-xs text-slate-300"}
            >
              {t === "CREATE" ? "Create Battle" : t === "PENDING" ? "Pending Requests" : t === "LIFECYCLE" ? "Lifecycle" : t === "HISTORY" ? "History" : "Rotate Pass"}
            </button>
          ))}
        </div>
      )}

      {/* User views */}
      {!auth.isAdmin && (
        <>
          {userTab === "LOBBY" && (
            <BattleLobby
              battles={battles}
              isAdmin={false}
              userTab={userBattleTab}
              onUserTab={setUserBattleTab}
              onSelect={setSelectedBattle}
              onJoin={setJoinTarget}
              onLifecycle={() => {}}
              busy={busy}
            />
          )}
          {userTab === "MY" && (
            <MyBattles battles={battles} participants={myParticipations} userId={auth.userId} onSelect={setSelectedBattle} />
          )}
          {userTab === "PASSCODE" && (
            <JoinByPasscode battles={battles} userId={auth.userId} defaultNickname={auth.userId} onSubmit={handleJoinByPasscode} busy={busy} />
          )}
          {userTab === "LEADERBOARD" && <Leaderboard battles={battles} />}
        </>
      )}

      {/* Admin views */}
      {auth.isAdmin && (
        <>
          {adminTab === "CREATE" && <CreateBattleForm busy={busy} onCreate={handleCreate} />}
          {adminTab === "PENDING" && <PendingRequests requests={requests} onReview={handleReview} busy={busy} />}
          {adminTab === "LIFECYCLE" && (
            <BattleLobby
              battles={battles}
              isAdmin={true}
              userTab="LIVE"
              onUserTab={() => {}}
              onSelect={setSelectedBattle}
              onJoin={() => {}}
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

      {/* Modals */}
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
    </div>
  );
}
