'use client';

import React, { useState } from 'react';

export interface AdminBattleSummary {
  id: string;
  title: string;
  visibility: 'admin' | 'app_and_admin';
  status: 'waiting' | 'live' | 'paused' | 'frozen' | 'ended';
  remaining_seconds: number;
  starting_capital_inr: number;
  leverage: number;
  swap_enabled: boolean;
  rules_frozen: boolean;
  max_dd_pct: number;
  is_test_mode: boolean;
}

export interface JoinRequestItem {
  id: string;
  battle_code: string;
  display_name: string;
  requested_role: 'trader' | 'spectator';
  created_at: string;
}

interface AdminCommandDeckProps {
  battle: AdminBattleSummary;
  adminUserId: string;
  clockDriftMs: number;
  pendingRequests: JoinRequestItem[];
  onRefresh: () => Promise<void> | void;
}

function formatHm(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

export function AdminCommandDeck({
  battle,
  adminUserId,
  clockDriftMs,
  pendingRequests,
  onRefresh,
}: AdminCommandDeckProps) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const driftWarn = Math.abs(clockDriftMs) > 1500;

  async function toggleVisibility(next: 'admin' | 'app_and_admin') {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/vip-battle/visibility', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          battle_id: battle.id,
          admin_user_id: adminUserId,
          visibility: next,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      setNotice(
        next === 'app_and_admin'
          ? 'Published to App + Admin immediately.'
          : 'Hidden from App — Admin Only.'
      );
      await onRefresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Visibility update failed');
    } finally {
      setBusy(false);
    }
  }

  async function runLifecycle(action: 'start' | 'pause' | 'resume' | 'freeze' | 'extend' | 'end') {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/vip-battle/lifecycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          battle_id: battle.id,
          admin_user_id: adminUserId,
          action,
          extend_seconds: 300,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      setNotice(`Lifecycle updated: ${action.toUpperCase()}`);
      await onRefresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Lifecycle error');
    } finally {
      setBusy(false);
    }
  }

  async function approveRequest(requestId: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/vip-battle/join-requests/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: requestId,
          admin_user_id: adminUserId,
          pass_code: 'VIP-LIVE',
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      setNotice('Join request approved with starting capital & baseline ranking.');
      await onRefresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Approval error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-[#0A0B0D] text-[#E6E8EC] border border-white/[0.08] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#C8A96A] font-medium">
              Admin Command
            </span>
            {battle.is_test_mode && (
              <span className="text-[10px] px-1.5 py-0.5 border border-[#C8A96A]/40 text-[#C8A96A]">
                REHEARSAL
              </span>
            )}
          </div>
          <h1 className="text-lg font-semibold tracking-tight mt-0.5">{battle.title}</h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
            <span
              className={`h-2 w-2 rounded-full ${
                driftWarn ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
              }`}
              title={`Clock drift: ${clockDriftMs}ms`}
            />
            <span className="text-white/70">Drift {clockDriftMs}ms</span>
          </div>

          <div className="inline-flex border border-white/[0.12] bg-[#111317]">
            <button
              type="button"
              disabled={busy}
              onClick={() => toggleVisibility('admin')}
              className={`px-3 py-1.5 text-xs transition ${
                battle.visibility === 'admin'
                  ? 'bg-[#C8A96A] text-[#0A0B0D] font-semibold'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              Admin Only
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => toggleVisibility('app_and_admin')}
              className={`px-3 py-1.5 text-xs transition ${
                battle.visibility === 'app_and_admin'
                  ? 'bg-[#10B981] text-[#0A0B0D] font-semibold'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              App + Admin
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs font-mono tabular-nums">
        <div className="bg-[#111317] border border-white/[0.06] p-3">
          <div className="text-white/50 text-[10px] uppercase">Status</div>
          <div className="mt-1 uppercase font-semibold">{battle.status}</div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-3">
          <div className="text-white/50 text-[10px] uppercase">Countdown</div>
          <div className="mt-1 font-semibold">{formatHm(battle.remaining_seconds)}</div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-3">
          <div className="text-white/50 text-[10px] uppercase">Start Capital</div>
          <div className="mt-1 font-semibold">₹{battle.starting_capital_inr.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-3">
          <div className="text-white/50 text-[10px] uppercase">Leverage / DD</div>
          <div className="mt-1 font-semibold">
            {battle.leverage}x · {battle.max_dd_pct}%
          </div>
        </div>
        <div className="bg-[#111317] border border-white/[0.06] p-3">
          <div className="text-white/50 text-[10px] uppercase">Rules Lock</div>
          <div className="mt-1 font-semibold">
            {battle.rules_frozen ? 'FROZEN' : 'DRAFT'} · {battle.swap_enabled ? 'INR SWAP' : 'NO SWAP'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['start', 'pause', 'resume', 'freeze', 'extend', 'end'] as const).map((act) => (
          <button
            key={act}
            type="button"
            disabled={busy}
            onClick={() => runLifecycle(act)}
            className={`px-3 py-1.5 text-xs font-medium border transition active:scale-[0.98] ${
              act === 'end'
                ? 'border-[#EF4444]/50 text-[#EF4444] hover:bg-[#EF4444]/10'
                : act === 'start' || act === 'resume'
                  ? 'border-[#10B981]/50 text-[#10B981] hover:bg-[#10B981]/10'
                  : 'border-white/[0.12] bg-[#111317] text-white/85 hover:border-white/25'
            }`}
          >
            {act === 'extend' ? '+5m Extend' : act.toUpperCase()}
          </button>
        ))}
      </div>

      {notice && (
        <div className="text-xs px-3 py-2 border border-[#C8A96A]/30 bg-[#171A21] text-[#E6E8EC]">
          {notice}
        </div>
      )}

      <div className="bg-[#111317] border border-white/[0.06] p-3">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs uppercase tracking-[0.12em] text-white/70">
            Mid-Battle Join Requests ({pendingRequests.length})
          </h2>
        </div>
        {pendingRequests.length === 0 ? (
          <p className="text-xs text-white/45">No pending join requests.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {pendingRequests.map((req) => (
              <div key={req.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono text-[#C8A96A] mr-2">{req.battle_code}</span>
                  <span className="font-medium">{req.display_name}</span>
                  <span className="ml-2 text-white/50 uppercase">({req.requested_role})</span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => approveRequest(req.id)}
                  className="px-2.5 py-1 bg-[#10B981] text-[#0A0B0D] font-semibold active:scale-[0.98]"
                >
                  Approve Entry
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}