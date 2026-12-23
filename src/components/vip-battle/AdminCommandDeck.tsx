'use client';

function toSafeBannerMessage(val: unknown, fallback = "Action failed"): string {
  if (Array.isArray(val)) return fallback;
  if (val && typeof val === "object") {
    const obj = val as { error?: unknown; message?: unknown };
    const candidate = obj.error ?? obj.message;
    if (typeof candidate === "string") {
      const t = candidate.trim();
      if (t && !t.startsWith("[") && !t.startsWith("{")) return t.slice(0, 200);
    }
    return fallback;
  }
  if (typeof val === "string") {
    const t = val.trim();
    if (!t || t.startsWith("[") || t.startsWith("{")) return fallback;
    return t.slice(0, 200);
  }
  return fallback;
}
import { computeBattleClock } from '@/lib/vip-battle/clock';
import { safeApiFetch } from '@/lib/vip-battle/client';
function parseAdminPayload(raw: string): Record<string, unknown> | unknown[] | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as Record<string, unknown> | unknown[];
  } catch {
    return { error: trimmed.slice(0, 240) };
  }
}

function sanitizeUiError(err: unknown, fallback = "Action failed"): string {
  if (Array.isArray(err)) return fallback;
  if (err && typeof err === "object") {
    const msg = (err as { error?: unknown; message?: unknown }).error ?? (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim() && !msg.trim().startsWith("[") && !msg.trim().startsWith("{")) {
      return msg.trim();
    }
    return fallback;
  }
  if (typeof err === "string") {
    const s = err.trim();
    if (!s || s.startsWith("[") || s.startsWith("{")) return fallback;
    return s.slice(0, 180);
  }
  return fallback;
}
function extractAdminError(payload: unknown, status: number, fallbackLabel: string): string {
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) return `${fallbackLabel} (HTTP ${status})`;
    return trimmed || `${fallbackLabel} (HTTP ${status})`;
  }
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const err = (payload as { error?: unknown; message?: unknown }).error ?? (payload as { message?: unknown }).message;
    if (typeof err === 'string' && err.trim()) return err.trim();
  }
  return `${fallbackLabel} (HTTP ${status})`;
}
function computeBattleRemainingSec(battle: { status?: string; ends_at?: string | null; remaining_seconds?: number | null; duration_seconds?: number | null; duration_sec?: number | null } | null): number {
  if (!battle) return 0;
  if (battle.status === 'LIVE' && battle.ends_at) {
    const diff = Math.floor((new Date(battle.ends_at).getTime() - Date.now()) / 1000);
    if (!Number.isNaN(diff)) return Math.max(0, diff);
  }
  if (typeof battle.remaining_seconds === 'number') return Math.max(0, battle.remaining_seconds);
  if (typeof battle.duration_seconds === 'number') return Math.max(0, battle.duration_seconds);
  if (typeof battle.duration_sec === 'number') return Math.max(0, battle.duration_sec);
  return 0;
}

import React, { useCallback, useEffect, useState } from 'react';
import { Crown, Copy, RefreshCw, Play, Pause, Square, Scissors, Eye, TrendingUp } from 'lucide-react';

interface BattleRow {
  id: string;
  title: string;
  tier: string;
  mode: string;
  status: string;
  visibility: string;
  leverage: number;
  starting_capital_inr: number;
  duration_seconds: number;
  trader_pass: string;
  spectator_pass: string;
  kyc_required: boolean;
  ends_at?: string | null;
  current_round?: number;
  total_rounds?: number;
}

interface AuditLogItem {
  id: string;
  action: string;
  detail: string;
  at: string;
}

export function AdminCommandDeck({
  userEmail = 'bharatpipsofficial@gmail.com',
  userId = 'BP001',
}: {
  userEmail?: string;
  userId?: string;
}) {
  const [title, setTitle] = useState('BharatPips VIP Desk #01');
  const [tier, setTier] = useState('PRO');
  const [mode, setMode] = useState<'SIMPLE' | 'MULTI_ROUND'>('SIMPLE');
  const [visibility, setVisibility] = useState<'APP' | 'LINK' | 'BOTH'>('BOTH');
  const [kycRequired, setKycRequired] = useState(true);
  const [capital, setCapital] = useState(100000);
  const [leverage, setLeverage] = useState(100);
  const [durationMins, setDurationMins] = useState(60);
  const [traderPass, setTraderPass] = useState('VIP-TRADE-01');
  const [spectatorPass, setSpectatorPass] = useState('VIP-WATCH-01');
  const [dailyDd, setDailyDd] = useState(3);
  const [maxDd, setMaxDd] = useState(6);
  const [noHedging, setNoHedging] = useState(true);
  const [slGrace, setSlGrace] = useState(180);
  const [totalRounds, setTotalRounds] = useState(3);
  const [entryFeeBp, setEntryFeeBp] = useState(0);
  const [prizePoolBp, setPrizePoolBp] = useState(0);
  const [allowedSymbols, setAllowedSymbols] = useState('XAUUSD,BTCUSDT,ETHUSDT,EURUSD');

  const [battles, setBattles] = useState<BattleRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pushAudit = (action: string, detail: string) => {
    setAuditLogs((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, action, detail, at: new Date().toLocaleTimeString() },
      ...prev.slice(0, 29),
    ]);
  };

  const loadBattles = useCallback(async () => {
    try {
      const res = await fetch('/api/vip-battle/social', { cache: 'no-store' });
      const rawText = await res.text(); let data: { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] } = {}; try { data = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] }) : {}; } catch { data = { ok: false, error: rawText || `HTTP ${res.status}` }; }
      if (data?.ok && Array.isArray(data.battles)) {
        setBattles(data.battles);
      }
    } catch {
      // ignore network hiccup
    }
  }, []);

  useEffect(() => {
    void loadBattles();
  }, [loadBattles]);

  const createDesk = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/vip-battle/admin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-admin-email': userEmail, 'x-admin-user-id': userId },
        body: JSON.stringify({
          action: 'CREATE',
          title,
          tier,
          mode,
          visibility,
          kycRequired,
          startingCapitalInr: capital,
          leverage,
          durationSeconds: durationMins * 60,
          traderPass,
          spectatorPass,
          totalRounds: mode === 'MULTI_ROUND' ? totalRounds : 1,
          entryFeeBp,
          prizePoolBp,
          rules: {
            daily_dd_pct: dailyDd,
            max_dd_pct: maxDd,
            noHedging,
            slGraceSeconds: slGrace,
            allowedSymbols: allowedSymbols.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
          },
          actorEmail: userEmail,
          actorUserId: userId,
        }),
      });
      const rawText = await res.text(); let data: { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] } = {}; try { data = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] }) : {}; } catch { data = { ok: false, error: rawText || `HTTP ${res.status}` }; }
      const isRowUpdated = Array.isArray(data) ? data.length > 0 : Boolean(data?.ok); if (!res.ok || (!data?.ok && !isRowUpdated)) {
        setError(extractAdminError(data, res.status, 'Admin action failed'));
      } else {
        setNotice(`Battle created: ${title} (${leverage}x)`);
        pushAudit('CREATE_DESK', `${title} · ${leverage}x · Fee ${entryFeeBp} / Pool ${prizePoolBp}`);
        await loadBattles();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e || 'Admin action failed'));
    } finally {
      setBusy(false);
    }
  };

  const patchStatus = async (battleId: string, status: 'LIVE' | 'PAUSED' | 'ENDED') => {
    setBusy(true);
    setError(null);
    try {
      const endsAt = status === 'LIVE' ? new Date(Date.now() + durationMins * 60 * 1000).toISOString() : undefined;
      const res = await fetch('/api/vip-battle/admin', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-admin-email': userEmail, 'x-admin-user-id': userId },
        body: JSON.stringify({
          battleId,
          status,
          endsAt,
          actorEmail: userEmail,
          actorUserId: userId,
        }),
      });
      const rawText = await res.text(); let data: { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] } = {}; try { data = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] }) : {}; } catch { data = { ok: false, error: rawText || `HTTP ${res.status}` }; }
      const isRowUpdated = Array.isArray(data) ? data.length > 0 : Boolean(data?.ok); if (!res.ok || (!data?.ok && !isRowUpdated)) {
        setError(extractAdminError(data, res.status, 'Admin action failed'));
      } else {
        setNotice(`Battle ${battleId} set to ${status}`);
        pushAudit('STATUS_CHANGE', `${battleId} -> ${status}`);
        await loadBattles();
      }
    } finally {
      setBusy(false);
    }
  };

  const rotatePasses = async (battleId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vip-battle/admin', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-admin-email': userEmail, 'x-admin-user-id': userId },
        body: JSON.stringify({
          action: 'ROTATE_PASS',
          battleId,
          actorEmail: userEmail,
          actorUserId: userId,
        }),
      });
      const rawText = await res.text(); let data: { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] } = {}; try { data = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] }) : {}; } catch { data = { ok: false, error: rawText || `HTTP ${res.status}` }; }
      const isRowUpdated = Array.isArray(data) ? data.length > 0 : Boolean(data?.ok); if (!res.ok || (!data?.ok && !isRowUpdated)) {
        setError(extractAdminError(data, res.status, 'Admin action failed'));
      } else {
        setNotice(`Rotated passes -> Trader: ${data.traderPass} | Watch: ${data.spectatorPass}`);
        pushAudit('ROTATE_PASS', `${battleId} -> ${data.traderPass}/${data.spectatorPass}`);
        await loadBattles();
      }
    } finally {
      setBusy(false);
    }
  };

  const runTickOrCut = async (battleId: string, action: 'TICK' | 'ROUND_CUT') => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vip-battle/tick', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-admin-email': userEmail, 'x-admin-user-id': userId },
        body: JSON.stringify({ battleId, action, keepTopN: 3 }),
      });
      const rawText = await res.text(); let data: { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] } = {}; try { data = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string; traderPass?: string; spectatorPass?: string; battles?: BattleRow[] }) : {}; } catch { data = { ok: false, error: rawText || `HTTP ${res.status}` }; }
      const isRowUpdated = Array.isArray(data) ? data.length > 0 : Boolean(data?.ok); if (!res.ok || (!data?.ok && !isRowUpdated)) {
        setError(extractAdminError(data, res.status, 'Admin action failed'));
      } else {
        setNotice(`${action} completed for ${battleId}`);
        pushAudit(action, battleId);
        await loadBattles();
      }
    } finally {
      setBusy(false);
    }
  };

    const deleteBattle = async (battleId: string) => {
    if (typeof window !== 'undefined' && !window.confirm('Delete this battle permanently?')) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vip-battle/admin', {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-email': userEmail,
          'x-admin-user-id': userId,
        },
        body: JSON.stringify({
          battleId,
          actorEmail: userEmail,
          actorUserId: userId,
        }),
      });
      const rawText = await res.text();
      let data: { ok?: boolean; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string }) : {};
      } catch {
        data = { ok: false, error: rawText || `HTTP ${res.status}` };
      }
      const isRowUpdated = Array.isArray(data) ? data.length > 0 : Boolean(data?.ok); if (!res.ok || (!data?.ok && !isRowUpdated)) {
        setError(extractAdminError(data, res.status, 'Admin action failed'));
      } else {
        setNotice(`Deleted battle ${battleId}`);
        pushAudit('DELETE_BATTLE', battleId);
        await loadBattles();
      }
    } finally {
      setBusy(false);
    }
  };

  const setVisibilityMode = async (battleId: string, nextVisibility: 'APP' | 'BOTH' | 'ADMIN') => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vip-battle/admin', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-email': userEmail,
          'x-admin-user-id': userId,
        },
        body: JSON.stringify({
          battleId,
          visibility: nextVisibility,
          actorEmail: userEmail,
          actorUserId: userId,
        }),
      });
      const rawText = await res.text();
      let data: { ok?: boolean; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string }) : {};
      } catch {
        data = { ok: false, error: rawText || `HTTP ${res.status}` };
      }
      const isRowUpdated = Array.isArray(data) ? data.length > 0 : Boolean(data?.ok); if (!res.ok || (!data?.ok && !isRowUpdated)) {
        setError(extractAdminError(data, res.status, 'Admin action failed'));
      } else {
        setNotice(`Visibility set to ${nextVisibility}`);
        pushAudit('VISIBILITY', `${battleId} -> ${nextVisibility}`);
        await loadBattles();
      }
    } finally {
      setBusy(false);
    }
  };

  const copyText = (val: string) => {
    navigator.clipboard?.writeText(val);
    setNotice(`Copied: ${val}`);
  };

  return (
    <div className="space-y-5 text-slate-100">
      <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Crown className="h-5 w-5 text-amber-400" />
          <div>
            <div className="text-sm font-black text-white">VIP Battle Admin Command</div>
            <div className="text-xs text-slate-400 font-mono">Locked root admin: {userEmail} · {userId}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadBattles()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-700"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {error && <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300 font-mono">{toSafeBannerMessage(error, "Request failed. Refresh and verify battle status.")}</div>}
      {notice && <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300 font-mono">{notice}</div>}

      <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-5 space-y-4">
        <div className="text-sm font-bold text-amber-300">Create VIP Battle Desk</div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Battle Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 text-white" />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Tier</span>
            <select value={tier} onChange={(e) => setTier(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 text-white">
              <option value="PRO">PRO</option>
              <option value="ELITE">ELITE</option>
              <option value="BEGINNER">BEGINNER</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Mode</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as 'SIMPLE' | 'MULTI_ROUND')} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 text-white">
              <option value="SIMPLE">SIMPLE (Timer End Winner)</option>
              <option value="MULTI_ROUND">MULTI_ROUND (Elimination)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Visibility</span>
            <select value={visibility} onChange={(e) => setVisibility(e.target.value as 'APP' | 'LINK' | 'BOTH')} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 text-white">
              <option value="BOTH">BOTH (App + Link)</option>
              <option value="APP">APP Only</option>
              <option value="LINK">LINK Only</option>`n              <option value="ADMIN">ADMIN Only</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Starting Capital (₹)</span>
            <input type="number" value={capital} onChange={(e) => setCapital(Number(e.target.value) || 0)} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono text-white" />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Duration (Minutes)</span>
            <input type="number" value={durationMins} onChange={(e) => setDurationMins(Number(e.target.value) || 1)} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono text-white" />
          </label>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="text-slate-400 font-mono">Battle Leverage (Locked for entire battle)</div>
          <div className="flex flex-wrap items-center gap-2">
            {[10, 25, 50, 100, 200].map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLeverage(lv)}
                className={`rounded-lg px-3 py-1.5 font-mono font-bold ${leverage === lv ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
              >
                {lv}x
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={500}
              value={leverage}
              onChange={(e) => setLeverage(Math.max(1, Number(e.target.value) || 1))}
              className="w-24 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1.5 font-mono text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Trader Passcode</span>
            <input value={traderPass} onChange={(e) => setTraderPass(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono text-white" />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Spectator Passcode</span>
            <input value={spectatorPass} onChange={(e) => setSpectatorPass(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono text-white" />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Allowed Symbols (comma separated)</span>
            <input value={allowedSymbols} onChange={(e) => setAllowedSymbols(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono text-white" />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Entry Fee (BP)</span>
            <input type="number" min={0} value={entryFeeBp} onChange={(e) => setEntryFeeBp(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono text-white" />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Prize Pool (BP)</span>
            <input type="number" min={0} value={prizePoolBp} onChange={(e) => setPrizePoolBp(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono text-white" />
          </label>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <label className="space-y-1 rounded-xl border border-slate-800 bg-[#141b29] p-2.5">
            <span className="text-slate-400">Daily DD %</span>
            <input type="number" value={dailyDd} onChange={(e) => setDailyDd(Number(e.target.value) || 0)} className="w-full bg-transparent font-mono font-bold text-white outline-none" />
          </label>
          <label className="space-y-1 rounded-xl border border-slate-800 bg-[#141b29] p-2.5">
            <span className="text-slate-400">Max DD %</span>
            <input type="number" value={maxDd} onChange={(e) => setMaxDd(Number(e.target.value) || 0)} className="w-full bg-transparent font-mono font-bold text-white outline-none" />
          </label>
          <label className="space-y-1 rounded-xl border border-slate-800 bg-[#141b29] p-2.5">
            <span className="text-slate-400">SL Grace (s)</span>
            <input type="number" value={slGrace} onChange={(e) => setSlGrace(Number(e.target.value) || 0)} className="w-full bg-transparent font-mono font-bold text-white outline-none" />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#141b29] p-2.5">
            <span className="text-slate-300">KYC Req</span>
            <input type="checkbox" checked={kycRequired} onChange={(e) => setKycRequired(e.target.checked)} />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#141b29] p-2.5">
            <span className="text-slate-300">No Hedging</span>
            <input type="checkbox" checked={noHedging} onChange={(e) => setNoHedging(e.target.checked)} />
          </label>
        </div>

        {mode === 'MULTI_ROUND' && (
          <label className="block max-w-xs space-y-1 text-xs">
            <span className="text-slate-400 font-mono">Total Rounds</span>
            <input type="number" min={2} max={10} value={totalRounds} onChange={(e) => setTotalRounds(Number(e.target.value) || 2)} className="w-full rounded-lg border border-slate-700 bg-[#141b29] px-3 py-2 font-mono text-white" />
          </label>
        )}

        <button
          disabled={busy}
          type="button"
          onClick={() => void createDesk()}
          className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          + Create Desk
        </button>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-5 space-y-3">
        <div className="text-sm font-bold text-white">Active VIP Battle Desks ({battles.length})</div>
        {battles.length === 0 ? (
          <div className="text-xs text-slate-400">No published battles found yet. Create one above.</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {battles.map((b) => (
              <div key={b.id} className="rounded-xl border border-slate-800 bg-[#141b29] p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-black text-white text-sm">{b.title}</div>
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-amber-300">{b.status}</span>
                </div>
                <div className="text-slate-400 font-mono">
                  {b.tier} · {b.mode} · {b.visibility} · {b.leverage ?? 100}x
                </div>
                <div className="flex flex-wrap gap-2">
                  {b.trader_pass && (
                    <button type="button" onClick={() => copyText(b.trader_pass)} className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 font-mono text-slate-300">
                      <Copy className="h-3 w-3" /> Trader: {b.trader_pass}
                    </button>
                  )}
                  {b.spectator_pass && (
                    <button type="button" onClick={() => copyText(b.spectator_pass)} className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 font-mono text-slate-300">
                      <Copy className="h-3 w-3" /> Watch: {b.spectator_pass}
                    </button>
                  )}
                  <button
                    disabled={busy}
                    type="button"
                    onClick={() => void rotatePasses(b.id)}
                    className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/20 px-2 py-1 font-mono text-amber-300"
                  >
                    Rotate Pass
                  </button>
                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400 font-mono">Scope:</span>
                  {(['APP', 'BOTH', 'ADMIN'] as const).map((scope) => (
                    <button
                      key={scope}
                      disabled={busy}
                      type="button"
                      onClick={() => void setVisibilityMode(b.id, scope)}
                      className={`rounded px-2 py-0.5 font-mono font-bold ${b.visibility === scope ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-300'}`}
                    >
                      {scope}
                    </button>
                  ))}
                  <button
                    disabled={busy}
                    type="button"
                    onClick={() => void deleteBattle(b.id)}
                    className="ml-auto rounded border border-rose-500/50 bg-rose-500/15 px-2.5 py-0.5 font-bold text-rose-300 hover:bg-rose-500/25"
                  >
                    Delete
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button disabled={busy} type="button" onClick={() => void patchStatus(b.id, 'LIVE')} className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 font-bold text-slate-950">
                    <Play className="h-3 w-3" /> Start LIVE
                  </button>
                  <button disabled={busy} type="button" onClick={() => void patchStatus(b.id, 'PAUSED')} className="inline-flex items-center gap-1 rounded bg-slate-700 px-2.5 py-1 font-bold text-white">
                    <Pause className="h-3 w-3" /> Pause
                  </button>
                  <button disabled={busy} type="button" onClick={() => void runTickOrCut(b.id, 'TICK')} className="rounded bg-sky-500 px-2.5 py-1 font-bold text-slate-950">
                    Run Tick
                  </button>
                  {b.mode === 'MULTI_ROUND' && (
                    <button disabled={busy} type="button" onClick={() => void runTickOrCut(b.id, 'ROUND_CUT')} className="inline-flex items-center gap-1 rounded bg-amber-400 px-2.5 py-1 font-bold text-slate-950">
                      <Scissors className="h-3 w-3" /> Round Cut
                    </button>
                  )}
                  <button disabled={busy} type="button" onClick={() => void patchStatus(b.id, 'ENDED')} className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 font-bold text-white">
                    <Square className="h-3 w-3" /> End
                  </button>
                  <a href={`/vip-battle/${b.id}`} className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/10 px-2.5 py-1 font-bold text-emerald-300">
                    <TrendingUp className="h-3 w-3" /> Join Trader
                  </a>
                  <a href={`/vip-battle/${b.id}/spectate`} className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/10 px-2.5 py-1 font-bold text-amber-300">
                    <Eye className="h-3 w-3" /> Join Spectator
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-4 space-y-2 text-xs">
        <div className="font-bold text-amber-300">Admin Audit Log</div>
        {auditLogs.length === 0 ? (
          <div className="text-slate-500">No admin actions logged in this session yet.</div>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto font-mono">
            {auditLogs.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded bg-[#141b29] px-3 py-1.5">
                <span><strong className="text-emerald-400">{item.action}</strong> · {item.detail}</span>
                <span className="text-slate-500">{item.at}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
async function sendBattleControl(battleId: string, action: string, extra?: Record<string, unknown>) {
  return safeApiFetch<{ ok?: boolean; error?: string }>('/api/vip-battle/admin', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ battleId, action, ...(extra ?? {}) }),
  });
}
