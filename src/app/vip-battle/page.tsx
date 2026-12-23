"use client";

import React, { useEffect, useState } from "react";
import { AdminBuilder, type AuditEntry } from "@/components/vip-battle/AdminBuilder";
import { TraderCockpit, type TraderRow } from "@/components/vip-battle/TraderCockpit";
import { SpectatorBoard, type SpectatorRow } from "@/components/vip-battle/SpectatorBoard";
import { BattleChatDrawer, type BattleMessage, type ChatRole } from "@/components/vip-battle/BattleChatDrawer";

interface BattleSummary {
  id: string;
  title: string;
  status: "LOBBY" | "LIVE" | "PAUSED" | "LOCKING" | "ENDED";
  seat_cap: number;
  symbols: string[];
  starting_capital_inr: number;
}

export default function VipBattlePage({
  currentUserId = "BP001",
  isAdmin = false,
}: {
  currentUserId?: string;
  isAdmin?: boolean;
}) {
  const [battles, setBattles] = useState<BattleSummary[]>([]);
  const [battleId, setBattleId] = useState<string>("");
  const [view, setView] = useState<"JOIN" | "ADMIN" | "TRADER" | "SPECTATOR">("JOIN");
  const [activeRole, setActiveRole] = useState<ChatRole>("SPECTATOR");
  const [passcode, setPasscode] = useState("");
  const [nickname, setNickname] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [joinedCount, setJoinedCount] = useState(0);
  const [watchersCount, setWatchersCount] = useState(0);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [rankBoard, setRankBoard] = useState<TraderRow[]>([]);
  const [spectatorRows, setSpectatorRows] = useState<SpectatorRow[]>([]);
  const [balanceInr, setBalanceInr] = useState(0);
  const [equityInr, setEquityInr] = useState(0);
  const [usedMarginInr, setUsedMarginInr] = useState(0);
  const [messages, setMessages] = useState<BattleMessage[]>([]);

  const selectedBattle = battles.find((b) => b.id === battleId) ?? null;

  async function loadBattles() {
    setErrorMsg(null);
    const res = await fetch("/api/vip-battle/battles", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to load VIP battles from Supabase.");
      return;
    }
    const list: BattleSummary[] = Array.isArray(data.battles) ? data.battles : [];
    setBattles(list);
    if (list.length && !battleId) setBattleId(list[0].id);
  }

  async function loadRoomData(targetId: string) {
    if (!targetId) return;
    const [chatRes, specRes] = await Promise.all([
      fetch(`/api/vip-battle/social?battleId=${encodeURIComponent(targetId)}`, { cache: "no-store" }),
      fetch(`/api/vip-battle/spectator?battleId=${encodeURIComponent(targetId)}&lastSyncMs=${Date.now()}`, { cache: "no-store" }),
    ]);

    if (chatRes.ok) {
      const chatData = await chatRes.json();
      const mapped: BattleMessage[] = (chatData.messages ?? []).map((m: Record<string, string>) => {
        const role = (["ADMIN", "TRADER", "SPECTATOR"].includes(m.sender_role) ? m.sender_role : "SPECTATOR") as ChatRole;
        const uid = m.sender_user_id || currentUserId;
        const nick = m.sender_nickname || uid;
        return {
          id: m.id,
          fixedId: uid,
          nickname: nick,
          role,
          text: m.body,
          time: new Date(m.created_at || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          profile: {
            fixedId: uid,
            nickname: nick,
            role,
            bio: "",
            battlesPlayed: 0,
            wins: 0,
            bestRank: 999,
            biggestComebackPct: 0,
          },
        };
      });
      setMessages(mapped);
    }

    if (specRes.ok) {
      const specData = await specRes.json();
      const board = Array.isArray(specData.board) ? specData.board : [];
      setWatchersCount(Number(specData.watchersCount ?? 0));
      setJoinedCount(board.length);
      setSpectatorRows(
        board.map((r: Record<string, unknown>, idx: number) => ({
          rank: idx + 1,
          userId: String(r.userId ?? ""),
          handle: String(r.handle ?? ""),
          equityInr: Number(r.equityInr ?? 0),
          returnPct: Number(r.returnPct ?? 0),
          status: (r.status as SpectatorRow["status"]) || "ACTIVE",
        }))
      );
      setRankBoard(
        board.map((r: Record<string, unknown>, idx: number) => ({
          rank: idx + 1,
          handle: String(r.handle ?? ""),
          returnPct: Number(r.returnPct ?? 0),
          status: (r.status as TraderRow["status"]) || "ACTIVE",
          isMe: String(r.userId ?? "") === currentUserId,
        }))
      );
      const mine = board.find((r: Record<string, unknown>) => String(r.userId ?? "") === currentUserId);
      if (mine) {
        const eq = Number(mine.equityInr ?? 0);
        setBalanceInr(eq);
        setEquityInr(eq);
        setUsedMarginInr(0);
      }
    }
  }

  useEffect(() => {
    loadBattles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!battleId) return;
    loadRoomData(battleId);
    const t = setInterval(() => loadRoomData(battleId), 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleId]);

  async function handleJoin(role: "TRADER" | "SPECTATOR") {
    setStatusMsg(null);
    setErrorMsg(null);
    if (!battleId) {
      setErrorMsg("Select or create a real battle first.");
      return;
    }
    const res = await fetch("/api/vip-battle/join", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": currentUserId,
      },
      body: JSON.stringify({
        battleId,
        passcode: passcode.trim(),
        nickname: nickname.trim(),
        requestedRole: role,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Join failed.");
      return;
    }
    setActiveRole(role);
    setView(role);
    setStatusMsg(
      data.duplicateNicknameWarning
        ? `Joined as ${role} (duplicate nickname in room).`
        : `Joined as ${role}.`
    );
    await loadRoomData(battleId);
  }

  async function handleAdminAction(action: string, payload?: Record<string, unknown>) {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!battleId) return;
    const res = await fetch("/api/vip-battle/admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-role": isAdmin ? "ADMIN" : "TRADER",
        "x-bp-user-id": currentUserId,
      },
      body: JSON.stringify({ action, battleId, payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Admin action rejected.");
      return;
    }
    setAuditLogs((prev) => [
      { id: String(Date.now()), action, actorId: currentUserId, time: new Date().toLocaleTimeString() },
      ...prev,
    ]);
    setStatusMsg(`Admin action applied: ${action}`);
    await loadBattles();
    await loadRoomData(battleId);
  }

  async function handleSend(text: string) {
    setErrorMsg(null);
    if (!battleId) return;
    const role: ChatRole = view === "ADMIN" && isAdmin ? "ADMIN" : activeRole;
    const res = await fetch("/api/vip-battle/social", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": currentUserId,
        "x-bp-role": role,
      },
      body: JSON.stringify({ battleId, message: text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Chat message rejected.");
      return;
    }
    await loadRoomData(battleId);
  }

  type BattleView = "JOIN" | "ADMIN" | "TRADER" | "SPECTATOR"; const tabs: BattleView[] = ["JOIN", ...(isAdmin ? (["ADMIN"] as const) : []), "TRADER", "SPECTATOR"];

  return (
    <main className="mx-auto max-w-7xl space-y-4 p-4 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0E131B] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-base font-bold text-cyan-300">BharatPips · VIP Trading Battle</h1>
          <select
            value={battleId}
            onChange={(e) => setBattleId(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-1.5 text-xs text-slate-100"
          >
            {!battles.length && <option value="">No battles in DB</option>}
            {battles.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title} ({b.status})
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2 text-xs">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setView(tab)}
              className={`rounded-lg px-3 py-1.5 font-semibold ${view === tab ? "bg-cyan-400 text-slate-950" : "border border-white/15"}`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-2 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-2 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      {view === "JOIN" && (
        <div className="mx-auto max-w-md space-y-3 rounded-2xl border border-white/10 bg-[#0E131B] p-5">
          <p className="font-mono text-xs text-cyan-300">Fixed Account ID: {currentUserId}</p>
          <h2 className="text-lg font-semibold">Enter Pass & Nickname</h2>
          <input
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Trader or Spectator Pass"
            className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm"
          />
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Display Nickname (2-24 chars)"
            className="w-full rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => handleJoin("TRADER")} className="rounded-lg bg-emerald-400 py-2 text-xs font-bold text-slate-950">
              Join as Trader
            </button>
            <button type="button" onClick={() => handleJoin("SPECTATOR")} className="rounded-lg bg-purple-400 py-2 text-xs font-bold text-slate-950">
              Join as Spectator
            </button>
          </div>
        </div>
      )}

      {view === "ADMIN" && isAdmin && selectedBattle && (
        <AdminBuilder
          battleId={selectedBattle.id}
          status={selectedBattle.status}
          joinedCount={joinedCount}
          seatCap={selectedBattle.seat_cap}
          symbols={selectedBattle.symbols ?? []}
          auditLogs={auditLogs}
          onAction={handleAdminAction}
        />
      )}

      {view === "TRADER" && (
        <TraderCockpit
          fixedId={currentUserId}
          nickname={nickname || currentUserId}
          status="ACTIVE"
          stale={false}
          lastSyncedLabel="DB synced"
          balanceInr={balanceInr}
          equityInr={equityInr}
          usedMarginInr={usedMarginInr}
          rankBoard={rankBoard}
          onPlaceOrder={async (payload) => {
            const res = await fetch("/api/vip-battle/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ battleId, ...payload }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) setErrorMsg(data.error || "Order rejected.");
            else setStatusMsg(`Order accepted: ${payload.side} ${payload.lot} ${payload.symbol}`);
          }}
        />
      )}

      {view === "SPECTATOR" && (
        <SpectatorBoard
          title={selectedBattle?.title || "VIP Battle"}
          watchersCount={watchersCount}
          stale={false}
          lastSyncedLabel="DB synced"
          ended={selectedBattle?.status === "ENDED"}
          rows={spectatorRows}
        />
      )}

      <div className="h-80">
        <BattleChatDrawer messages={messages} onSend={handleSend} />
      </div>
    </main>
  );
}