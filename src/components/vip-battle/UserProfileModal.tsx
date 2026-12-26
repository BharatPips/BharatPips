"use client";

import { useEffect, useState } from "react";
import { vipFetch } from "./types";

interface Props {
  userId: string;
  onClose: () => void;
}

export function UserProfileModal({ userId, onClose }: Props) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [friendState, setFriendState] = useState<any>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const r = await vipFetch<any>(`/api/vip-battle/user-profile?userId=${encodeURIComponent(userId)}`);
    if (r.ok && r.data) {
      setProfile(r.data.profile);
      setFriendState(r.data.friendState || {});
    } else {
      setMsg(r.error || "Profile load failed");
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, [userId]);

  async function friendAction(action: "SEND" | "ACCEPT" | "REJECT" | "REMOVE") {
    setBusy(true);
    try {
      const r = await vipFetch<any>("/api/vip-battle/friends", {
        method: "POST",
        body: { action, targetUserId: userId },
      });
      if (r.ok) {
        setMsg(`Friend ${action.toLowerCase()} done.`);
        await load();
      } else {
        setMsg(r.error || "Action failed");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md space-y-4 rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#101829] to-[#090d16] p-5 text-xs shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 border border-amber-400/40 font-mono font-extrabold text-amber-300">
              {userId.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="font-extrabold text-white text-sm">{profile?.nickname || userId}</div>
              <div className="font-mono text-[11px] text-amber-300">#{userId}</div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white text-sm">✕</button>
        </div>

        {loading ? (
          <div className="text-slate-400">Loading profile...</div>
        ) : (
          <>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Bio</div>
              <div className="text-slate-200">{profile?.bio || "No bio set."}</div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
                <div className="text-[10px] text-slate-400">BP Balance</div>
                <div className="font-bold text-amber-300">{profile?.bp_balance ?? 0} BP</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
                <div className="text-[10px] text-slate-400">Trades</div>
                <div className="font-bold text-white">{profile?.total_trades ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
                <div className="text-[10px] text-slate-400">KYC</div>
                <div className="font-bold text-emerald-400">{profile?.kyc_status || "—"}</div>
              </div>
            </div>

            {msg && <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-amber-200">{msg}</div>}

            {!friendState.isSelf && (
              <div className="flex gap-2">
                {friendState.friends ? (
                  <button type="button" disabled={busy} onClick={() => friendAction("REMOVE")} className="flex-1 rounded-xl bg-slate-800 px-3 py-2 font-bold text-slate-300">
                    Remove Friend
                  </button>
                ) : friendState.sent ? (
                  <button type="button" disabled className="flex-1 rounded-xl bg-slate-800 px-3 py-2 font-bold text-amber-300">
                    Request Sent
                  </button>
                ) : friendState.incoming ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => friendAction("ACCEPT")} className="flex-1 rounded-xl bg-emerald-400 px-3 py-2 font-extrabold text-slate-950">
                      Accept Request
                    </button>
                    <button type="button" disabled={busy} onClick={() => friendAction("REJECT")} className="rounded-xl bg-rose-600 px-3 py-2 font-bold text-white">
                      Reject
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busy} onClick={() => friendAction("SEND")} className="flex-1 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-3 py-2 font-extrabold text-slate-950">
                    + Add Friend
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
