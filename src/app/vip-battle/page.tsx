"use client";

export default function VipBattlePage(_props: {
  currentUserId?: string;
  currentUserEmail?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0b0f18] p-6 text-slate-300">
      <div className="text-sm font-semibold text-white">VIP Battles</div>
      <p className="mt-1 text-xs text-slate-400">Clean slate — ready to build step by step.</p>
    </div>
  );
}