"use client";

import { useState } from "react";
import { VIP_RULE_METAS, createDefaultVipRules, countActiveVipRules, type VipRuleKey, type VipRuleMeta, type VipRulesMap } from "@/lib/vip-battle/rules";

interface Props {
  busy?: boolean;
  onCreate: (input: {
    title: string;
    tier: "BEGINNER" | "PRO" | "ELITE";
    mode: "SIMPLE" | "PRO_DD";
    visibility: "ADMIN" | "APP" | "BOTH";
    starting_capital_inr: number;
    leverage: number;
    duration_seconds: number;
    trader_seat_cap: number;
    spectator_seat_cap: number;
    require_approval: boolean;
    auto_join: boolean;
    entry_fee_bp: number;
    allowed_symbols: string[];
    rules_json: VipRulesMap;
    trader_pass: string;
    spectator_pass: string;
  }) => void;
}

const SYMBOLS = ["XAUUSD", "BTCUSDT", "ETHUSDT", "EURUSD", "GBPUSD", "US30"];
const LEV_PRESETS = [1, 10, 50, 100, 200, 500, 1000, 2000];

export function CreateBattleForm({ busy, onCreate }: Props) {
  const [title, setTitle] = useState("");
  const [tier, setTier] = useState<"BEGINNER" | "PRO" | "ELITE">("PRO");
  const [mode, setMode] = useState<"SIMPLE" | "PRO_DD">("PRO_DD");
  const [visibility, setVisibility] = useState<"ADMIN" | "APP" | "BOTH">("BOTH");
  const [capital, setCapital] = useState(100000);
  const [leverage, setLeverage] = useState(100);
  const [durationMin, setDurationMin] = useState(120);
  const [traderCap, setTraderCap] = useState(25);
  const [spectatorCap, setSpectatorCap] = useState(200);
  const [requireApproval, setRequireApproval] = useState(true);
  const [autoJoin, setAutoJoin] = useState(true);
  const [entryFee, setEntryFee] = useState(0);
  const [traderPass, setTraderPass] = useState("");
  const [spectatorPass, setSpectatorPass] = useState("");
  const [symbols, setSymbols] = useState<string[]>(["XAUUSD", "BTCUSDT", "ETHUSDT", "EURUSD"]);
  const [rules, setRules] = useState<VipRulesMap>(() => createDefaultVipRules());
  const [ruleTab, setRuleTab] = useState<"ALL" | VipRuleMeta["category"]>("ALL");

  const activeCount = countActiveVipRules(rules);
  const visibleRules = ruleTab === "ALL" ? VIP_RULE_METAS : VIP_RULE_METAS.filter((m) => m.category === ruleTab);

  function toggleRule(key: VipRuleKey) {
    setRules((prev) => ({ ...prev, [key]: { ...prev[key], enabled: !prev[key].enabled } }));
  }
  function updateRuleValue(key: VipRuleKey, raw: string) {
    const n = Number(raw);
    setRules((prev) => ({ ...prev, [key]: { ...prev[key], value: Number.isFinite(n) ? n : 0 } }));
  }
  function toggleSymbol(s: string) {
    setSymbols((prev) => (prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s]));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onCreate({
      title: title.trim(),
      tier,
      mode,
      visibility,
      starting_capital_inr: capital,
      leverage,
      duration_seconds: Math.round(durationMin * 60),
      trader_seat_cap: traderCap,
      spectator_seat_cap: spectatorCap,
      require_approval: requireApproval,
      auto_join: autoJoin,
      entry_fee_bp: entryFee,
      allowed_symbols: symbols,
      rules_json: rules,
      trader_pass: traderPass.trim(),
      spectator_pass: spectatorPass.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-amber-400/25 bg-[#0e1524] p-4 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Battle Title" className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
        <select value={visibility} onChange={(e) => setVisibility(e.target.value as "ADMIN" | "APP" | "BOTH")} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white">
          <option value="BOTH">BOTH (App + Admin)</option>
          <option value="APP">APP Only</option>
          <option value="ADMIN">ADMIN Only</option>
        </select>
        <select value={tier} onChange={(e) => setTier(e.target.value as "BEGINNER" | "PRO" | "ELITE")} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white">
          <option value="BEGINNER">BEGINNER</option>
          <option value="PRO">PRO</option>
          <option value="ELITE">ELITE</option>
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <label className="space-y-1"><span className="text-slate-400">Capital (INR)</span><input type="number" value={capital} onChange={(e) => setCapital(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
        <label className="space-y-1"><span className="text-slate-400">Leverage</span><input type="number" min={1} max={2000} value={leverage} onChange={(e) => setLeverage(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
        <label className="space-y-1"><span className="text-slate-400">Duration (Min)</span><input type="number" min={1} value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
        <label className="space-y-1"><span className="text-slate-400">Trader Seats</span><input type="number" min={1} value={traderCap} onChange={(e) => setTraderCap(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
        <label className="space-y-1"><span className="text-slate-400">Spectator Seats</span><input type="number" min={1} value={spectatorCap} onChange={(e) => setSpectatorCap(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {LEV_PRESETS.map((lv) => (
          <button key={lv} type="button" onClick={() => setLeverage(lv)} className={leverage === lv ? "rounded-lg bg-emerald-400 px-2.5 py-1 text-[11px] font-bold text-slate-950" : "rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300"}>
            {lv}x
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input value={traderPass} onChange={(e) => setTraderPass(e.target.value)} placeholder="Trader Passcode" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
        <input value={spectatorPass} onChange={(e) => setSpectatorPass(e.target.value)} placeholder="Spectator Passcode" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
        <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2">
          <input type="checkbox" checked={requireApproval} onChange={(e) => setRequireApproval(e.target.checked)} />
          <span>Require Admin Approval</span>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2">
          <input type="checkbox" checked={autoJoin} onChange={(e) => setAutoJoin(e.target.checked)} />
          <span>Auto-join in LOBBY</span>
        </label>
        <label className="space-y-1"><span className="text-slate-400">Entry Fee (BP)</span><input type="number" min={0} value={entryFee} onChange={(e) => setEntryFee(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" /></label>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SYMBOLS.map((s) => (
          <button key={s} type="button" onClick={() => toggleSymbol(s)} className={symbols.includes(s) ? "rounded-lg border border-amber-400/50 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-200" : "rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-400"}>
            {s}
          </button>
        ))}
      </div>

      <div className="space-y-2 border-t border-slate-800 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-amber-300">Rules ({activeCount}/23 Active)</span>
          <div className="flex gap-1.5 text-[11px]">
            {(["ALL", "EXECUTION", "RISK", "TIME_LIMITS", "WAR"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setRuleTab(t)} className={ruleTab === t ? "rounded-lg bg-slate-700 px-2.5 py-1 text-white" : "rounded-lg bg-slate-900 px-2.5 py-1 text-slate-400"}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {visibleRules.map((meta) => {
            const st = rules[meta.key];
            return (
              <div key={meta.key} onClick={() => toggleRule(meta.key)} className={st?.enabled ? "flex items-center justify-between gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/10 px-3 py-2 cursor-pointer" : "flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 cursor-pointer"}>
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{meta.label}</div>
                  <div className="text-[10px] text-slate-400 truncate">{meta.desc}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {meta.hasValue && (
                    <input type="number" value={st?.value ?? meta.defaultValue} disabled={!st?.enabled} onClick={(e) => e.stopPropagation()} onChange={(e) => updateRuleValue(meta.key, e.target.value)} className={st?.enabled ? "w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-right text-white" : "w-16 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 text-right text-slate-600 cursor-not-allowed"} />
                  )}
                  <button type="button" onClick={(e) => { e.stopPropagation(); toggleRule(meta.key); }} className={st?.enabled ? "rounded-lg bg-emerald-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-950" : "rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-slate-400"}>
                    {st?.enabled ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button type="submit" disabled={busy} className="rounded-xl bg-emerald-400 px-5 py-2.5 font-extrabold text-slate-950">
        {busy ? "Creating..." : "Create Battle"}
      </button>
    </form>
  );
}
