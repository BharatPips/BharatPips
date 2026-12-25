"use client";

import { VipBattleArena } from "@/components/VipBattleArena";

export default function VipBattlePage(props: {
  currentUserId?: string;
  currentUserEmail?: string;
}) {
  const userId = (props.currentUserId || "BP001").replace(/^#/, "").toUpperCase();
  const displayName =
    props.currentUserEmail?.split("@")[0] ||
    (userId === "BP001" ? "BharatPips Admin" : userId);

  return <VipBattleArena userId={userId} displayName={displayName} />;
}