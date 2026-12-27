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
  const [likeBusy, setLikeBusy] = useState(false);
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

  async function toggleLike() {
    if (likeBusy || !profile) return;
    setLikeBusy(true);
    try {
      const r = await vipFetch<any>(`/api/vip-battle/user-profile`, {
        method: "POST",
        body: { userId, action: profile.likedByMe ? "UNLIKE" : "LIKE" },
      });
      if (r.ok) {
        setProfile((p: any) => ({
          ...p,
          likes: profile.likedByMe ? Math.max(0, p.likes - 1) : p.likes + 1,
          likedByMe: !profile.likedByMe,
        }));
      }
    } finally {
      setLikeBusy(false);
    }
  }

  const badgeStyle = profile?.style || "";
  const record = `${profile?.wins ?? 0}W / ${profile?.losses ?? 0}L`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md space-y-4 rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#101829] to-[#090d16] p-5 text-xs shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/30 to-yellow-500/20 border border-amber-400/50 font-mono font-extrabold text-amber-200 text-lg">
              {userId.slice(2, 4).toUpperCase() || userId.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <div className="font-extrabold text-white text-sm">{profile?.nickname || userId}</div>
                {profile?.is_admin && (
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">ADMIN</span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-mono text-[11px] font-bold text-amber-300">#{userId}</span>
                {badgeStyle && (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                    {badgeStyle}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white text-sm">✕</button>
        </div>

        {loading ? (
          <div className="text-slate-400 py-6 text-center">Loading profile...</div>
        ) : (
          <>
            {/* Bio (Instagram style) */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Bio</div>
              <div className="text-slate-100 whitespace-pre-wrap leading-relaxed">
                {profile?.bio?.trim() ? profile.bio : "No bio set."}
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-center">
                <div className="text-[10px] text-slate-400">Record</div>
                <div className="font-extrabold text-white mt-0.5">{record}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-center">
                <div className="text-[10px] text-slate-400">Streak</div>
                <div className="font-extrabold text-emerald-400 mt-0.5">{profile?.streak ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-center">
                <div className="text-[10px] text-slate-400">Likes</div>
                <div className="font-extrabold text-rose-400 mt-0.5">{profile?.likes ?? 0}</div>
              </div>
            </div>

            {/* Secondary stats */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-center">
                <div className="text-[10px] text-slate-400">BP Balance</div>
                <div className="font-bold text-amber-300">{profile?.bp_balance ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-center">
                <div className="text-[10px] text-slate-400">Trades</div>
                <div className="font-bold text-white">{profile?.total_trades ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-center">
                <div className="text-[10px] text-slate-400">KYC</div>
                <div className="font-bold text-emerald-400">{profile?.kyc_status || "—"}</div>
              </div>
            </div>

            {/* Like button (Instagram style) */}
            {!friendState.isSelf && (
              <button
                type="button"
                disabled={likeBusy}
                onClick={toggleLike}
                className={
                  profile?.likedByMe
                    ? "w-full rounded-xl bg-rose-500/20 border border-rose-500/50 px-3 py-2 font-extrabold text-rose-300 disabled:opacity-50"
                    : "w-full rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 px-3 py-2 font-extrabold text-white disabled:opacity-50"
                }
              >
                {profile?.likedByMe ? `♥ Liked (${profile?.likes ?? 0})` : `♡ Like (${profile?.likes ?? 0})`}
              </button>
            )}

            {msg && <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-amber-200">{msg}</div>}

            {/* Friend button */}
            {!friendState.isSelf && (
              <div className="flex gap-2">
                {friendState.friends ? (
                  <button type="button" disabled={busy} onClick={() => friendAction("REMOVE")} className="flex-1 rounded-xl bg-slate-800 px-3 py-2 font-bold text-slate-300">
                    ✓ Friends — Remove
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
