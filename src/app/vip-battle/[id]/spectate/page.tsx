import React from 'react';
import { SpectatorBoard } from '@/components/vip-battle/SpectatorBoard';

export default async function VipBattleSpectatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main className="mx-auto max-w-6xl p-4"><SpectatorBoard battleId={decodeURIComponent(id)} /></main>;
}