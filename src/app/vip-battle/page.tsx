"use client";

import React, { useEffect, useState } from "react";
import { AdminBuilder, type AuditEntry } from "@/components/vip-battle/AdminBuilder";
import { TraderCockpit, type TraderRow } from "@/components/vip-battle/TraderCockpit";
import { SpectatorBoard, type SpectatorRow } from "@/components/vip-battle/SpectatorBoard";
import { BattleChatDrawer, type BattleMessage, type ChatRole } from "@/components/vip-battle/BattleChatDrawer";

const OWNER_IDS = new Set(["BP001"]);
const OWNER_EMAILS = new Set(["bharatpipsofficial@gmail.com"]);

interface BattleSummary {
  id: string;
  title: string;
  status: "LOBBY" | "LIVE" | "PAUSED" | "LOCKING" | "ENDED";
  seat_cap: number;
  symbols: string[];
  starting_capital_inr: number;
}

type BattleView = "JOIN" | "ADMIN" | "TRADER" | "SPECTATOR";

export default function VipBattlePage({
  currentUserId = "BP001",
  currentUserEmail = "bharatpipsofficial@gmail.com",
}: {
  currentUserId?: string;
  currentUserEmail?: string;
}) {
  const cleanId = currentUserId.replace(/^#/, "").toUpperCase();
  const isOwnerAdmin =
    OWNER_IDS.has(cleanId) || OWNER_EMAILS.has(currentUserEmail.trim().toLowerCase());

  const [battles, setBattles] = useState<BattleSummary[]>([]);
  const [battleId, setBattleId] = useState<string>("");
  const [view, setView] = useState<BattleView>("JOIN");
  const [activeRole, setActiveRole] = useState<ChatRole>("SPECTATOR");
  const [passcode, setPasscode] = useState("");
  const [nickname, setNickname] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Admin battle creator form state
  const [title, setTitle] = useState("");
  const [traderPass, setTraderPass] = useState("");
  const [spectatorPass, setSpectatorPass] = useState("");
  const [seatCap, setSeatCap] = useState(25);
  const [startingCapitalInr, setStartingCapitalInr] = useState(100000);
  const [maxLeverage, setMaxLeverage] = useState(20);
  const [maxDrawdownPct, setMaxDrawdownPct] = useState(10);
  const [isPublic, setIsPublic] = useState(true);
  const [symbols, setSymbols] = useState<string[]>(["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"]);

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
      setErrorMsg(data.error || "BATTLES_QUERY_FAILED");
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
        const uid = m.sender_user_id || cleanId;
        const nick = m.sender_nickname || uid;
        return {
          id: m.id,
          fixedId: uid,
          nickname: nick,
          role,
          text: m.body,
          time: new Date(m.created_at || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          profile: { fixedId: uid, nickname: nick, role, bio: "", battlesPlayed: 0, wins: 0, bestRank: 999, biggestComebackPct: 0 },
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
          isMe: String(r.userId ?? "") === cleanId,
        }))
      );
      const mine = board.find((r: Record<string, unknown>) => String(r.userId ?? "") === cleanId);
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

  async function handleCreateBattle(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch("/api/vip-battle/battles", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
      },
      body: JSON.stringify({
        title,
        traderPass,
        spectatorPass,
        seatCap,
        startingCapitalInr,
        maxLeverage,
        maxDrawdownPct,
        isPublic,
        symbols,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "BATTLE_CREATE_FAILED");
      return;
    }
    setStatusMsg(`Battle created: ${data.battle.title}`);
    setTitle("");
    setTraderPass("");
    setSpectatorPass("");
    setBattleId(data.battle.id);
    await loadBattles();
  }

  async function handleJoin(role: "TRADER" | "SPECTATOR") {
    setStatusMsg(null);
    setErrorMsg(null);
    if (!battleId) {
      setErrorMsg("Select a battle first.");
      return;
    }
    const res = await fetch("/api/vip-battle/join", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
      },
      body: JSON.stringify({ battleId, passcode: passcode.trim(), nickname: nickname.trim(), requestedRole: role }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Join failed.");
      return;
    }
    setActiveRole(role);
    setView(role);
    setStatusMsg(data.duplicateNicknameWarning ? `Joined as ${role} (duplicate nickname).` : `Joined as ${role}.`);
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
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
      },
      body: JSON.stringify({ action, battleId, payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || "Admin action rejected.");
      return;
    }
    setAuditLogs((prev) => [{ id: String(Date.now()), action, actorId: cleanId, time: new Date().toLocaleTimeString() }, ...prev]);
    setStatusMsg(`Admin action applied: ${action}`);
    await loadBattles();
    await loadRoomData(battleId);
  }

  async function handleSend(text: string) {
    setErrorMsg(null);
    if (!battleId) return;
    const role: ChatRole = view === "ADMIN" && isOwnerAdmin ? "ADMIN" : activeRole;
    const res = await fetch("/api/vip-battle/social", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bp-user-id": cleanId,
        "x-bp-email": currentUserEmail,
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

  const tabs: BattleView[] = ["JOIN", ...(isOwnerAdmin ? (["ADMIN"] as const) : []), "TRADER", "SPECTATOR"];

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
          <p className="font-mono text-xs text-cyan-300">Fixed Account ID: {cleanId}</p>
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

      {view === "ADMIN" && isOwnerAdmin && (
        <div className="space-y-4">
          <form onSubmit={handleCreateBattle} className="grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#0E131B] p-5 md:grid-cols-3">
            <h2 className="text-sm font-bold text-cyan-300 md:col-span-3">Create Public / Private VIP Battle</h2>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Battle Title (e.g. Gold Scalpers Arena)"
              className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-xs"
            />
            <input
              value={traderPass}
              onChange={(e) => setTraderPass(e.target.value)}
              placeholder="Trader Passcode (min 4 chars)"
              className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-xs"
            />
            <input
              value={spectatorPass}
              onChange={(e) => setSpectatorPass(e.target.value)}
              placeholder="Spectator Passcode (min 4 chars)"
              className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-xs"
            />
            <input type="number" value={seatCap} onChange={(e) => setSeatCap(Number(e.target.value))} placeholder="Seat Cap" className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-xs" />
            <input type="number" value={startingCapitalInr} onChange={(e) => setStartingCapitalInr(Number(e.target.value))} placeholder="Starting Capital INR" className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-xs" />
            <input type="number" value={maxLeverage} onChange={(e) => setMaxLeverage(Number(e.target.value))} placeholder="Max Leverage" className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-xs" />
            <input type="number" value={maxDrawdownPct} onChange={(e) => setMaxDrawdownPct(Number(e.target.value))} placeholder="Max Drawdown %" className="rounded-lg border border-white/15 bg-[#090D14] px-3 py-2 text-xs" />
            <div className="flex flex-wrap gap-2 text-xs">
              {(["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"] as const).map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setSymbols((prev) => (prev.includes(sym) ? prev.filter((x) => x !== sym) : [...prev, sym]))}
                  className={`rounded px-2 py-1 ${symbols.includes(sym) ? "bg-cyan-400 text-slate-950 font-bold" : "border border-white/15"}`}
                >
                  {sym}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
              Public Battle (visible in lobby)
            </label>
            <button type="submit" className="rounded-lg bg-emerald-400 py-2 text-xs font-bold text-slate-950 md:col-span-3">
              Publish Battle to DB
            </button>
          </form>

          {selectedBattle && (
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
        </div>
      )}

      {view === "TRADER" && (
        <TraderCockpit
          fixedId={cleanId}
          nickname={nickname || cleanId}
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