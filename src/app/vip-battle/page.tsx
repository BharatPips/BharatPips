"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { isVipOwnerAdmin } from "@/lib/vip-battle/auth";
import {
  VIP_RULE_METAS,
  countActiveVipRules,
  createDefaultVipRules,
  type VipRuleKey,
  type VipRuleMeta,
  type VipRulesMap,
} from "@/lib/vip-battle/rules";

type VipBattleItem = {
  id: string;
  title: string;
  rules?: Partial<VipRulesMap>;
  created_at: string;
  created_by: string;
};

type CategoryTab = "ALL" | VipRuleMeta["category"];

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
  const [rules, setRules] = useState<VipRulesMap>(() => createDefaultVipRules());
  const [ruleTab, setRuleTab] = useState<CategoryTab>("ALL");
  const [battles, setBattles] = useState<VipBattleItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeCount = useMemo(() => countActiveVipRules(rules), [rules]);

  const visibleRules = useMemo(() => {
    if (ruleTab === "ALL") return VIP_RULE_METAS;
    return VIP_RULE_METAS.filter((m) => m.category === ruleTab);
  }, [ruleTab]);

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

  function toggleRule(key: VipRuleKey) {
    setRules((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !prev[key].enabled },
    }));
  }

  function updateRuleValue(key: VipRuleKey, raw: string) {
    const num = Number(raw);
    setRules((prev) => ({
      ...prev,
      [key]: { ...prev[key], value: Number.isFinite(num) ? num : 0 },
    }));
  }

  function setAllRules(enabled: boolean) {
    setRules((prev) => {
      const next = { ...prev };
      for (const meta of VIP_RULE_METAS) {
        next[meta.key] = { ...next[meta.key], enabled };
      }
      return next;
    });
  }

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
      rules,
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
        body: JSON.stringify({ title: cleanTitle, rules }),
      });
      const data = await res.json().catch(() => null);
      const saved: VipBattleItem = res.ok && data?.battle ? data.battle : fallbackItem;

      const next = [saved, ...readLocalBattles().filter((x) => x.id !== saved.id)];
      writeLocalBattles(next);
      setBattles(next);
      setTitle("");
      setRules(createDefaultVipRules());
      setShowCreate(false);
      setStatusMsg("Battle created with " + countActiveVipRules(saved.rules) + " active prop rules.");
    } catch {
      const next = [fallbackItem, ...readLocalBattles()];
      writeLocalBattles(next);
      setBattles(next);
      setTitle("");
      setRules(createDefaultVipRules());
      setShowCreate(false);
      setStatusMsg("Saved locally with " + countActiveVipRules(fallbackItem.rules) + " rules.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 rounded-3xl border border-slate-800/80 bg-[#080c14] p-5 sm:p-6 text-slate-200 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-white">VIP Battles</h1>
          <p className="text-xs text-slate-400">
            {isAdmin ? "Admin create mode active." : "Battles list."}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.97]"
          >
            {showCreate ? "Close Create" : "+ Create Battle"}
          </button>
        )}
      </div>

      {isAdmin && showCreate && (
        <form
          onSubmit={(e) => void handleCreateBattle(e)}
          className="space-y-5 rounded-2xl border border-amber-400/25 bg-gradient-to-b from-[#101726] to-[#0b101b] p-4 sm:p-5 shadow-inner"
        >
          {/* Battle Title Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter VIP Battle Title (e.g. Gold Prop Challenge #01)"
              className="min-w-0 flex-1 rounded-xl border border-slate-700/80 bg-slate-950/90 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-6 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition active:scale-[0.97] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Battle"}
            </button>
          </div>

          {/* Prop & Risk Rules Header */}
          <div className="space-y-3 border-t border-slate-800/80 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-black uppercase tracking-widest text-amber-300">
                  Prop &amp; Risk Rules (18)
                </span>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-mono font-bold text-emerald-300">
                  {activeCount} Active
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setAllRules(true)}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 hover:bg-emerald-500/20"
                >
                  Enable All
                </button>
                <button
                  type="button"
                  onClick={() => setAllRules(false)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "ALL", label: "All (18)" },
                  { id: "EXECUTION", label: "Execution (6)" },
                  { id: "RISK", label: "Risk & Loss (5)" },
                  { id: "TIME_LIMITS", label: "Limits & Time (7)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRuleTab(tab.id)}
                  className={
                    ruleTab === tab.id
                      ? "rounded-lg bg-amber-400/20 border border-amber-400/50 px-3 py-1 text-[11px] font-bold text-amber-200"
                      : "rounded-lg bg-slate-900/80 border border-slate-800 px-3 py-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Rule Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {visibleRules.map((meta) => {
                const state = rules[meta.key];
                const isOn = Boolean(state?.enabled);
                return (
                  <div
                    key={meta.key}
                    onClick={() => toggleRule(meta.key)}
                    role="button"
                    tabIndex={0}
                    className={
                      isOn
                        ? "group flex items-center justify-between gap-3 rounded-xl border border-emerald-400/45 bg-gradient-to-r from-emerald-500/12 to-slate-950/90 px-3.5 py-3 shadow-[0_0_20px_rgba(16,185,129,0.08)] transition cursor-pointer"
                        : "group flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-950/75 px-3.5 py-3 hover:border-slate-700 transition cursor-pointer"
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Smooth Toggle Switch */}
                      <div
                        className={
                          isOn
                            ? "relative h-5 w-9 shrink-0 rounded-full bg-emerald-400 transition-colors"
                            : "relative h-5 w-9 shrink-0 rounded-full bg-slate-700 transition-colors"
                        }
                      >
                        <div
                          className={
                            isOn
                              ? "absolute top-0.5 left-[18px] h-4 w-4 rounded-full bg-slate-950 shadow transition-all"
                              : "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-slate-300 shadow transition-all"
                          }
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">{meta.label}</div>
                        <div className="truncate text-[10px] text-slate-400">{meta.desc}</div>
                      </div>
                    </div>

                    {/* Right Value Input or Status Badge */}
                    {meta.hasValue ? (
                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="number"
                          step={meta.step ?? 1}
                          min={meta.min ?? 0}
                          value={state?.value ?? meta.defaultValue}
                          onChange={(e) => updateRuleValue(meta.key, e.target.value)}
                          className={
                            isOn
                              ? "w-16 rounded-lg border border-emerald-400/40 bg-slate-900 px-2 py-1 text-right font-mono text-xs font-bold text-emerald-200 focus:outline-none"
                              : "w-16 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2 py-1 text-right font-mono text-xs text-slate-300 focus:outline-none"
                          }
                        />
                        <span className="w-10 text-[10px] font-mono text-slate-400">{meta.unit}</span>
                      </div>
                    ) : (
                      <span
                        className={
                          isOn
                            ? "shrink-0 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-300"
                            : "shrink-0 rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-[10px] font-mono text-slate-500"
                        }
                      >
                        {isOn ? "ON · " + meta.unit : "OFF"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </form>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-200">
          {statusMsg}
        </div>
      )}

      {/* Battles List */}
      <div className="space-y-2.5">
        {battles.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-5 text-xs text-slate-400">
            No battles yet.
          </div>
        ) : (
          battles.map((b) => {
            const totalActive = countActiveVipRules(b.rules);
            const activeTags = VIP_RULE_METAS.filter((m) => b.rules?.[m.key]?.enabled).slice(0, 4);
            return (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-[#0d1320] px-4 py-3.5 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{b.title}</span>
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-300">
                      {totalActive} Rules
                    </span>
                  </div>
                  {activeTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeTags.map((tag) => (
                        <span
                          key={tag.key}
                          className="rounded-md bg-slate-900 border border-slate-800 px-2 py-0.5 text-[10px] font-mono text-slate-300"
                        >
                          {tag.label}
                          {tag.hasValue ? `: ${b.rules?.[tag.key]?.value ?? tag.defaultValue}${tag.unit}` : ""}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="font-mono text-[11px] text-slate-400">{b.id}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}