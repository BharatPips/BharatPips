'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import '@/styles/vip-battle.css';
import { useBattleRealtime } from '@/hooks/vip-battle/useBattleRealtime';
import { AdminCommandDeck, type AdminBattleSummary, type JoinRequestItem } from '@/components/vip-battle/AdminCommandDeck';
import { TraderCockpit, type CandleBar, type RankRow, type TraderTradeRow } from '@/components/vip-battle/TraderCockpit';
import { SpectatorFloor, type SpectatorTraderRow } from '@/components/vip-battle/SpectatorFloor';
import { BattleChatRoom, type BattleChatMessage } from '@/components/vip-battle/BattleChatRoom';

export default function VipBattlePage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const battleId = params?.id ?? '';
  const requestedView = (searchParams?.get('view') ?? 'trader') as 'admin' | 'trader' | 'spectator';

  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return null;
    return createClient(url, key);
  }, []);

  const [activeView, setActiveView] = useState<'admin' | 'trader' | 'spectator'>(requestedView);
  const [userId, setUserId] = useState<string>('');
  const [battleCode, setBattleCode] = useState<string>('BP001');
  const [battle, setBattle] = useState<AdminBattleSummary | null>(null);
  const [participants, setParticipants] = useState<SpectatorTraderRow[]>([]);
  const [trades, setTrades] = useState<TraderTradeRow[]>([]);
  const [messages, setMessages] = useState<BattleChatMessage[]>([]);
  const [pendingRequests, setPendingRequests] = useState<JoinRequestItem[]>([]);
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [timeframe, setTimeframe] = useState<string>('5m');
  const [livePrice, setLivePrice] = useState<number>(1.085);
  const [tickFlash, setTickFlash] = useState<'up' | 'down' | null>(null);
  const [clockDriftMs, setClockDriftMs] = useState<number>(0);

  useEffect(() => {
    setActiveView(requestedView);
  }, [requestedView]);

  const hydrate = useCallback(async () => {
    if (!supabase || !battleId) return;

    const t0 = performance.now();
    const { data: authData } = await supabase.auth.getUser();
    const uid = authData.user?.id ?? '';
    if (uid) setUserId(uid);

    const { data: battleRow } = await supabase
      .from('vip_battles')
      .select('*')
      .eq('id', battleId)
      .maybeSingle();

    if (battleRow) {
      const rules = (battleRow.rules_json ?? {}) as { max_dd_pct?: number };
      setBattle({
        id: String(battleRow.id),
        title: String(battleRow.title ?? 'VIP Battle'),
        visibility: battleRow.visibility === 'app_and_admin' ? 'app_and_admin' : 'admin',
        status: battleRow.status ?? 'waiting',
        remaining_seconds: Number(battleRow.remaining_seconds ?? 0),
        starting_capital_inr: Number(battleRow.starting_capital_inr ?? 100000),
        leverage: Number(battleRow.leverage ?? 100),
        swap_enabled: Boolean(battleRow.swap_enabled ?? true),
        rules_frozen: Boolean(battleRow.rules_frozen ?? false),
        max_dd_pct: Number(rules.max_dd_pct ?? 3),
        is_test_mode: Boolean(battleRow.is_test_mode ?? false),
      });
    }

    const { data: partRows } = await supabase
      .from('battle_participants')
      .select('*, profiles(battle_code, display_name)')
      .eq('battle_id', battleId)
      .eq('is_kicked', false);

    if (partRows) {
      const mapped: SpectatorTraderRow[] = partRows
        .filter((p) => p.role === 'trader')
        .map((p) => {
          const prof = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
          const startCap = Number(p.starting_capital_inr ?? 100000);
          const cash = Number(p.cash_balance_inr ?? startCap);
          const floating = Number(p.floating_pnl_inr ?? 0);
          const liveCap = Number((cash + floating).toFixed(2));
          const overallPnl = Number((liveCap - startCap).toFixed(2));
          const growthPct = startCap > 0 ? Number(((overallPnl / startCap) * 100).toFixed(2)) : 0;
          const ddLimit = (startCap * 3) / 100;
          const ddUsed = Math.max(0, startCap - liveCap);
          return {
            user_id: String(p.user_id),
            battle_code: String(prof?.battle_code ?? p.pass_code ?? 'BP000'),
            display_name: String(prof?.display_name ?? 'Trader'),
            is_late_join: Boolean(p.is_late_join),
            is_breached: Boolean(p.is_breached),
            starting_capital_inr: startCap,
            live_capital_inr: liveCap,
            floating_pnl_inr: floating,
            overall_pnl_inr: overallPnl,
            growth_pct: growthPct,
            margin_used_inr: Number(p.margin_used_inr ?? 0),
            leverage_used: Number(battleRow?.leverage ?? 100),
            dd_proximity_pct: ddLimit > 0 ? Math.min(100, (ddUsed / ddLimit) * 100) : 0,
            peak_capital_inr: Number(p.peak_capital_inr ?? liveCap),
            floor_capital_inr: Number(p.floor_capital_inr ?? liveCap),
            total_trades: Number(p.total_trades ?? 0),
            winning_trades: Number(p.winning_trades ?? 0),
            avg_holding_seconds: Number(p.avg_holding_seconds ?? 0),
            highest_profit_inr: Number(p.highest_profit_inr ?? 0),
            highest_loss_inr: Number(p.highest_loss_inr ?? 0),
            joined_at: String(p.joined_at ?? new Date().toISOString()),
          };
        });
      setParticipants(mapped);
      const self = mapped.find((m) => m.user_id === uid);
      if (self) setBattleCode(self.battle_code);
    }

    if (uid) {
      const { data: tradeRows } = await supabase
        .from('battle_trades')
        .select('*')
        .eq('battle_id', battleId)
        .eq('user_id', uid)
        .order('created_at', { ascending: false });
      if (tradeRows) setTrades(tradeRows as TraderTradeRow[]);
    }

    const { data: chatRows } = await supabase
      .from('battle_chat_messages')
      .select('*')
      .eq('battle_id', battleId)
      .order('created_at', { ascending: true })
      .limit(200);
    if (chatRows) setMessages(chatRows as BattleChatMessage[]);

    const { data: reqRows } = await supabase
      .from('battle_join_requests')
      .select('id, requested_role, created_at, profiles(battle_code, display_name)')
      .eq('battle_id', battleId)
      .eq('status', 'pending');
    if (reqRows) {
      setPendingRequests(
        reqRows.map((r) => {
          const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
          return {
            id: String(r.id),
            battle_code: String(prof?.battle_code ?? 'BP000'),
            display_name: String(prof?.display_name ?? 'Member'),
            requested_role: r.requested_role === 'spectator' ? 'spectator' : 'trader',
            created_at: String(r.created_at),
          };
        })
      );
    }

    setClockDriftMs(Math.round(performance.now() - t0));
  }, [supabase, battleId]);

  const rt = useBattleRealtime(supabase, battleId || null, hydrate);

  useEffect(() => {
    setCandles((prev) => {
      if (prev.length > 0) return prev;
      const base = 1.085;
      return Array.from({ length: 40 }, (_, i) => {
        const o = base + Math.sin(i * 0.25) * 0.004;
        const c = o + Math.cos(i * 0.4) * 0.002;
        return {
          time: `${i}`,
          open: o,
          high: Math.max(o, c) + 0.001,
          low: Math.min(o, c) - 0.001,
          close: c,
        };
      });
    });
  }, [timeframe]);

  const ranked = useMemo(() => {
    return [...participants]
      .sort((a, b) => {
        if (a.is_breached !== b.is_breached) return a.is_breached ? 1 : -1;
        if (b.live_capital_inr !== a.live_capital_inr) return b.live_capital_inr - a.live_capital_inr;
        return a.joined_at.localeCompare(b.joined_at);
      })
      .map((p, i): RankRow => ({
        rank: i + 1,
        battle_code: p.battle_code,
        display_name: p.display_name,
        growth_pct: p.growth_pct,
        total_trades: p.total_trades,
        winning_trades: p.winning_trades,
        is_self: p.user_id === userId,
      }));
  }, [participants, userId]);

  const selfParticipant = useMemo(
    () => participants.find((p) => p.user_id === userId) ?? null,
    [participants, userId]
  );

  async function handleConfirmSlTp(
    tradeId: string,
    sl: number | null,
    tp: number | null,
    estLoss: number,
    estProfit: number
  ) {
    await fetch('/api/vip-battle/sl-tp/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotency_key: `sltp-${tradeId}-${Date.now()}`,
        battle_id: battleId,
        user_id: userId,
        trade_id: tradeId,
        sl_price: sl,
        tp_price: tp,
        estimated_loss_inr: estLoss,
        estimated_profit_inr: estProfit,
      }),
    });
    await hydrate();
  }

  async function handleCloseBatch(mode: 'all' | 'winners' | 'losers') {
    await fetch('/api/vip-battle/orders/close', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotency_key: `close-${battleId}-${userId}-${Date.now()}`,
        battle_id: battleId,
        user_id: userId,
        mode,
        exit_prices_by_symbol: { EURUSD: livePrice },
      }),
    });
    await hydrate();
  }

  async function handleSendMessage(body: string) {
    if (!supabase || !userId) return;
    await supabase.from('battle_chat_messages').insert({
      battle_id: battleId,
      sender_user_id: userId,
      sender_code: battleCode,
      sender_role: activeView === 'admin' ? 'admin' : activeView === 'spectator' ? 'spectator' : 'trader',
      message_type: 'user',
      body,
    });
  }

  async function handleFriendRequest(targetUserId: string) {
    if (!supabase || !userId) return;
    await supabase.from('user_friend_requests').upsert(
      { requester_id: userId, target_id: targetUserId, status: 'pending' },
      { onConflict: 'requester_id,target_id' }
    );
  }

  if (!battle) {
    return (
      <main className="vip-terminal min-h-screen p-6 font-mono text-xs text-white/70">
        Loading VIP Battle terminal… ({rt.reconnecting ? 'Reconnecting' : 'Syncing'})
      </main>
    );
  }

  return (
    <main className="vip-terminal min-h-screen p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="inline-flex border border-white/[0.12] bg-[#111317]">
          {(['admin', 'trader', 'spectator'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveView(tab)}
              className={`px-3 py-1.5 uppercase ${
                activeView === tab ? 'bg-[#C8A96A] text-[#0A0B0D] font-semibold' : 'text-white/70'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="text-white/55 tabular-nums">
          {rt.connected ? 'LIVE SYNC' : rt.reconnecting ? 'RECONNECTING' : 'STANDBY'} · Rev #{rt.revision}
        </div>
      </div>

      {activeView === 'admin' && (
        <AdminCommandDeck
          battle={battle}
          adminUserId={userId}
          clockDriftMs={clockDriftMs}
          pendingRequests={pendingRequests}
          onRefresh={hydrate}
        />
      )}

      {activeView === 'trader' && (
        <TraderCockpit
          battleId={battle.id}
          userId={userId}
          battleCode={battleCode}
          status={battle.status}
          remainingSeconds={battle.remaining_seconds}
          leverage={battle.leverage}
          swapEnabled={battle.swap_enabled}
          startingCapitalInr={selfParticipant?.starting_capital_inr ?? battle.starting_capital_inr}
          cashBalanceInr={
            selfParticipant
              ? selfParticipant.live_capital_inr - selfParticipant.floating_pnl_inr
              : battle.starting_capital_inr
          }
          marginUsedInr={selfParticipant?.margin_used_inr ?? 0}
          breachBufferPct={selfParticipant?.dd_proximity_pct ?? 0}
          isBreached={selfParticipant?.is_breached ?? false}
          symbol="EURUSD"
          timeframe={timeframe}
          onTimeframeChange={(tf) => {
            setTimeframe(tf);
            setTickFlash((prev) => (prev === 'up' ? 'down' : 'up'));
          }}
          candles={candles}
          livePrice={livePrice}
          tickFlash={tickFlash}
          trades={trades}
          topThreeRanks={ranked.slice(0, 3)}
          selfRank={ranked.find((r) => r.is_self) ?? null}
          onPlaceMarketOrder={async (side, lots, sl, tp) => {
            if (!supabase || !userId) return;
            await supabase.from('battle_trades').insert({
              battle_id: battle.id,
              participant_id: userId,
              user_id: userId,
              symbol: 'EURUSD',
              side,
              order_type: 'market',
              status: 'open',
              lots,
              leverage_used: battle.leverage,
              margin_locked_inr: Number(((lots * 100000 * livePrice * 84) / battle.leverage).toFixed(2)),
              entry_price: livePrice,
              sl_price: sl,
              tp_price: tp,
              sl_tp_confirmed: Boolean(sl || tp),
              opened_at: new Date().toISOString(),
            });
            await hydrate();
          }}
          onConfirmSlTp={handleConfirmSlTp}
          onCloseBatch={handleCloseBatch}
          onCancelPending={async (tradeId) => {
            if (!supabase) return;
            await supabase.from('battle_trades').update({ status: 'cancelled' }).eq('id', tradeId);
            await hydrate();
          }}
        />
      )}

      {activeView === 'spectator' && (
        <SpectatorFloor
          title={battle.title}
          status={battle.status}
          remainingSeconds={battle.remaining_seconds}
          leverage={battle.leverage}
          swapEnabled={battle.swap_enabled}
          rows={participants}
        />
      )}

      <BattleChatRoom
        battleId={battle.id}
        currentUserId={userId}
        isMuted={false}
        isBlocked={false}
        messages={messages}
        blockedUserIds={[]}
        onSendMessage={handleSendMessage}
        onSendFriendRequest={handleFriendRequest}
      />
    </main>
  );
}