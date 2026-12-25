import React from 'react';
import { TraderCockpit } from '@/components/vip-battle/TraderCockpit';

export default async function VipBattleTraderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main className="mx-auto max-w-6xl p-4"><TraderCockpit battleId={decodeURIComponent(id)} /></main>;
}