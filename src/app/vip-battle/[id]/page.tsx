import { TraderCockpit } from '@/components/vip-battle/TraderCockpit';

export default async function VipBattleTraderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TraderCockpit battleId={id} />;
}