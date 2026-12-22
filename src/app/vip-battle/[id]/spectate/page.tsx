import { SpectatorBoard } from '@/components/vip-battle/SpectatorBoard';

export default async function VipBattleSpectatorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SpectatorBoard battleId={id} />;
}