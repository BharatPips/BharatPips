"use client";

import { useEffect, useState } from "react";

export function LiveBio({ userId, fallback }: { userId: string; fallback?: string }) {
  const [bio, setBio] = useState<string>(() => {
    try {
      const m = JSON.parse(localStorage.getItem("bp_user_bios") || "{}");
      return String(m?.[userId] || fallback || "").trim();
    } catch { return String(fallback || "").trim(); }
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        if (!url || !key) return;

        const res = await fetch(
          `${url}/rest/v1/profiles?user_id=ilike.${encodeURIComponent(userId)}&select=bio&limit=1`,
          {
            headers: { apikey: key, Authorization: `Bearer ${key}` },
            cache: "no-store",
          }
        );
        const rows = await res.json();
        const dbBio = String(rows?.[0]?.bio || "").trim();
        if (alive && dbBio) {
          setBio(dbBio);
          try {
            const m = JSON.parse(localStorage.getItem("bp_user_bios") || "{}");
            m[userId] = dbBio;
            localStorage.setItem("bp_user_bios", JSON.stringify(m));
          } catch {}
        }
      } catch {}
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, [userId]);

  if (loading && !bio) return <span className="text-slate-400">Loading bio...</span>;
  return <>{bio || "No bio set."}</>;
}
