"use client";

import { useCallback, useEffect, useState } from "react";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";

type VipBattleItem = {
  id: string;
  title: string;
  created_at: string;
  created_by: string;
};

const STORAGE_KEY = "bp_vip_battles_v1";

function readLocalBattles(): VipBattleItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalBattles(list: VipBattleItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

export default function VipBattlePage(props: {
  currentUserId?: string;
  currentUserEmail?: string;
}) {
  const isAdmin = isVipOwnerAdmin(props.currentUserId, props.currentUserEmail);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [battles, setBattles] = useState<VipBattleItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadBattles = useCallback(async () => {
    const local = readLocalBattles();
    setBattles(local);

    if (!isAdmin) return;
    try {
      const res = await fetch("/api/vip-battle/admin", {
        cache: "no-store",
        headers: {
          "x-bp-user-id": props.currentUserId ?? "",
          "x-bp-email": props.currentUserEmail ?? "",
        },
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (Array.isArray(data?.battles) && data.battles.length > 0) {
        const merged = new Map<string, VipBattleItem>();
        for (const item of data.battles) merged.set(item.id, item);
        for (const item of local) if (!merged.has(item.id)) merged.set(item.id, item);
        const finalList = Array.from(merged.values());
        writeLocalBattles(finalList);
        setBattles(finalList);
      }
    } catch {}
  }, [isAdmin, props.currentUserId, props.currentUserEmail]);

  useEffect(() => {
    void loadBattles();
  }, [loadBattles]);

  async function handleCreateBattle(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || saving) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setStatusMsg("Battle title likho.");
      return;
    }

    setSaving(true);
    setStatusMsg(null);

    const fallbackItem: VipBattleItem = {
      id: "vip-" + Date.now().toString(36),
      title: cleanTitle,
      created_at: new Date().toISOString(),
      created_by: props.currentUserId || props.currentUserEmail || "BP001",
    };

    try {
      const res = await fetch("/api/vip-battle/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-bp-user-id": props.currentUserId ?? "",
          "x-bp-email": props.currentUserEmail ?? "",
        },
        body: JSON.stringify({ title: cleanTitle }),
      });
      const data = await res.json().catch(() => null);
      const saved: VipBattleItem = res.ok && data?.battle ? data.battle : fallbackItem;

      const next = [saved, ...readLocalBattles().filter((x) => x.id !== saved.id)];
      writeLocalBattles(next);
      setBattles(next);
      setTitle("");
      setShowCreate(false);
      setStatusMsg("Battle created & synced.");
    } catch {
      const next = [fallbackItem, ...readLocalBattles()];
      writeLocalBattles(next);
      setBattles(next);
      setTitle("");
      setShowCreate(false);
      setStatusMsg("Saved locally.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0b0f18] p-6 text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-white">VIP Battles</h1>
          <p className="text-xs text-slate-400">
            {isAdmin ? "Admin create mode active." : "Battles list."}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            {showCreate ? "Close Create" : "Create Battle"}
          </button>
        )}
      </div>

      {isAdmin && showCreate && (
        <form
          onSubmit={(e) => void handleCreateBattle(e)}
          className="flex flex-wrap gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4"
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Battle title"
            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Battle"}
          </button>
        </form>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs text-amber-200">
          {statusMsg}
        </div>
      )}

      <div className="space-y-2">
        {battles.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400">
            No battles yet.
          </div>
        ) : (
          battles.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-xs"
            >
              <span className="font-semibold text-white">{b.title}</span>
              <span className="font-mono text-slate-400">{b.id}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}