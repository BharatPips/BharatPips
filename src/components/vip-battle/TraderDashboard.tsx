"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LightweightTradingChart from "@/components/LightweightTradingChart";
import { MARKET_SYMBOLS, fetchHistoricalCandles, calcPositionPnl, type TimeframeKey, type CandleBar } from "@/data/marketFeed";
import { computeTradeMargin } from "@/lib/tradingEngine";
import { isRuleEnabled, getRuleValue, VIP_RULE_METAS } from "@/lib/vip-battle/rules";
import type { VipBattleRow, VipParticipantRow } from "./types";
import { vipFetch } from "./types";
import { ChatPanel } from "./ChatPanel";
import { useBinanceWS } from "@/hooks/useBinanceWS";
import { ModifyTradeModal } from "./ModifyTradeModal";

interface Props {
  battle: VipBattleRow;
  participant: VipParticipantRow;
  onBreach?: () => void;
  onUserClick?: (bpId: string) => void;
}

const BREACH_RULES = new Set([
  "maxDailyLossUsd",
  "maxFloatingLossPct",
  "maxDrawdownFromPeakPct",
  "maxConsecutiveLosses",
  "dailyProfitCapPct",
  "inactivityLimitDays",
]);

const todayStr = () => new Date().toDateString();

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
};

function specFor(symbol: string) {
  return (
    MARKET_SYMBOLS.find((s) => s.symbol === symbol) ||
    MARKET_SYMBOLS.find((s) => s.symbol === (symbol === "BTCUSD" ? "BTCUSDT" : symbol === "ETHUSD" ? "ETHUSDT" : symbol)) ||
    MARKET_SYMBOLS[0]
  );
}

export function TraderDashboard({ battle, participant, onBreach, onUserClick }: Props) {
  const userId = participant.user_id;
  const nickname = participant.nickname;
  const accountKey = `vip:${battle.id}:${userId}`;
  const symbols = battle.allowed_symbols?.length ? battle.allowed_symbols : ["BTCUSDT", "ETHUSDT", "XAUUSD"];

  const [symbol, setSymbol] = useState(symbols[0] || "BTCUSDT");
  const [tf, setTf] = useState<TimeframeKey>("1m");
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [livePrice, setLivePrice] = useState<number>(0);
  const [prices, setPrices] = useState<Record<string, number>>({});

  const [balance, setBalance] = useState<number>(Number(battle.starting_capital_inr) || 1000);
  const [realizedPnl, setRealizedPnl] = useState<number>(0);
  const [openTrades, setOpenTrades] = useState<any[]>([]);
  const [closedTrades, setClosedTrades] = useState<any[]>([]);
  const [peakEquity, setPeakEquity] = useState<number>(Number(battle.starting_capital_inr) || 1000);
  const [loaded, setLoaded] = useState(false);

  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [lot, setLot] = useState<number>(0.1);
  const [slInput, setSlInput] = useState<string>("");
  const [tpInput, setTpInput] = useState<string>("");
  const [msg, setMsg] = useState<string | null>(null);
  const [msgType, setMsgType] = useState<"info" | "reject" | "breach" | "ok">("info");
  const [showHistory, setShowHistory] = useState(false);
  const [tick, setTick] = useState(0);
  const [localBreached, setLocalBreached] = useState(false);
  const [modifyTradeId, setModifyTradeId] = useState<string | null>(null);

  const syncTimer = useRef<number | null>(null);
  const anchorRef = useRef<number>(0);
  const breachRef = useRef(false);
  const recentOrderTimesRef = useRef<number[]>([]);
  const symbolRef = useRef(symbol);

  useEffect(() => { symbolRef.current = symbol; }, [symbol]);

  const breached = participant.status === "BREACHED" || localBreached;
  const rules = (battle.rules_json || {}) as Record<string, { enabled?: boolean; value?: number }>;
  const activeRulesList = VIP_RULE_METAS.filter((m) => rules[m.key]?.enabled);
  const spec = useMemo(() => specFor(symbol), [symbol]);
  const leverage = Number(battle.leverage) || 100;

  function say(text: string, type: "info" | "reject" | "breach" | "ok" = "info") {
    setMsg(text);
    setMsgType(type);
  }

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/trades?accountKey=${encodeURIComponent(accountKey)}`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        const st = data?.state;
        if (st) {
          if (Number.isFinite(Number(st.balance))) setBalance(Number(st.balance));
          if (Number.isFinite(Number(st.realizedPnlInr))) setRealizedPnl(Number(st.realizedPnlInr));
          if (Array.isArray(st.openTrades)) setOpenTrades(st.openTrades);
          if (Array.isArray(st.closedTrades)) setClosedTrades(st.closedTrades);
          if (Number.isFinite(Number(st.peakEquity))) setPeakEquity(Number(st.peakEquity));
        }
      } catch {}
      setLoaded(true);
    })();
  }, [accountKey]);

  useEffect(() => {
    let alive = true;
    const mySymbol = symbol;
    setCandles([]);
    setLivePrice(0);
    anchorRef.current = 0;

    (async () => {
      const c = await fetchHistoricalCandles(mySymbol, tf, 500);
      if (!alive) return;
      setCandles(c);
      const last = c[c.length - 1];
      if (last) {
        anchorRef.current = last.close;
        setLivePrice(last.close);
        setPrices((p) => ({ ...p, [mySymbol]: last.close }));
      }
    })();

    const t = setInterval(async () => {
      const c = await fetchHistoricalCandles(mySymbol, tf, 100);
      if (!alive) return;
      const last = c[c.length - 1];
      if (last) {
        anchorRef.current = last.close;
        setLivePrice(last.close);
        setPrices((p) => ({ ...p, [mySymbol]: last.close }));
      }
    }, 500);

    return () => { alive = false; clearInterval(t); };
  }, [symbol, tf]);

  useEffect(() => {
    const nonActive = symbols.filter((s) => s !== symbol);
    if (nonActive.length === 0) return;
    let alive = true;
    const fetchBg = async () => {
      try {
        const results = await Promise.all(
          nonActive.map(async (sym) => {
            const c = await fetchHistoricalCandles(sym, tf, 5);
            const last = c[c.length - 1];
            return { sym, price: last?.close ?? 0 };
          })
        );
        if (!alive) return;
        const updates: Record<string, number> = {};
        for (const r of results) {
          if (r.price > 0) updates[r.sym] = r.price;
        }
        if (Object.keys(updates).length > 0) setPrices((p) => ({ ...p, ...updates }));
      } catch {}
    };
    fetchBg();
    const t = setInterval(fetchBg, 1000);
    return () => { alive = false; clearInterval(t); };
  }, [symbol, tf, symbols.join(",")]);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const remainingSec = useMemo(() => {
    const now = Date.now();
    if (battle.status === "LIVE" && battle.ends_at) return Math.max(0, Math.floor((new Date(battle.ends_at).getTime() - now) / 1000));
    if (battle.status === "PAUSED" && battle.paused_remaining_sec != null) return Number(battle.paused_remaining_sec) || 0;
    if (battle.status === "LOBBY") return Number(battle.duration_seconds) || 0;
    return 0;
  }, [battle.status, battle.ends_at, battle.paused_remaining_sec, battle.duration_seconds, tick]);

  const account = useMemo(() => {
    const usedMargin = openTrades.reduce((acc, t) => acc + Number(t.requiredMargin || 0), 0);
    const floatingPnl = openTrades.reduce((acc, t) => {
      const px = prices[t.symbol] || t.entryPrice;
      const sp = specFor(t.symbol);
      const pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
      return acc + pnlUsd;
    }, 0);
    const equity = Number((balance + floatingPnl).toFixed(2));
    const freeMargin = Number((equity - usedMargin).toFixed(2));
    return { usedMargin: Number(usedMargin.toFixed(2)), floatingPnl: Number(floatingPnl.toFixed(2)), equity, freeMargin };
  }, [balance, openTrades, prices]);

  useEffect(() => {
    if (!loaded) return;
    setPeakEquity((prev) => Math.max(prev || 0, account.equity, balance));
  }, [loaded, account.equity, balance]);

  const syncNow = useCallback(async () => {
    try {
      await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountKey,
          accountLabel: `VIP: ${battle.title}`,
          competitionLabel: battle.title,
          balance,
          realizedPnlInr: realizedPnl,
          openTrades,
          closedTrades,
          equity: account.equity,
          floatingPnlInr: account.floatingPnl,
          usedMargin: account.usedMargin,
          peakEquity,
          prices,
        }),
      });
    } catch {}
  }, [accountKey, battle.title, balance, realizedPnl, openTrades, closedTrades, account, peakEquity, prices]);

  useEffect(() => {
    if (!loaded) return;
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    syncTimer.current = window.setTimeout(() => { void syncNow(); }, 300);
  }, [loaded, syncNow]);

  const isTimeUp = remainingSec <= 0 || ["LOCKING", "ENDED", "ARCHIVED", "CANCELLED"].includes(battle.status);
  const canTrade = battle.status === "LIVE" && !isTimeUp && !breached;

  useBinanceWS(symbols, (sym, price) => {
    setPrices((prev) => ({ ...prev, [sym]: price }));
    if (sym === symbolRef.current) {
      setLivePrice(price);
      anchorRef.current = price;
    }
  });

  function closeAllPositions(reason: string) {
    if (openTrades.length === 0) return;
    let bal = balance;
    let realized = realizedPnl;
    const newClosed = [...closedTrades];
    for (const t of openTrades) {
      const px = prices[t.symbol] || t.entryPrice;
      const sp = specFor(t.symbol);
      let pnl = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
      if (pnl < 0 && -pnl > bal) pnl = -bal;
      bal = Number((bal + pnl).toFixed(2));
      realized = Number((realized + pnl).toFixed(2));
      newClosed.unshift({
        ...t,
        exitPrice: px,
        realizedPnl,
        closedAt: new Date().toISOString(),
        reason,
      });
    }
    setOpenTrades([]);
    setClosedTrades(newClosed);
    setBalance(bal);
    setRealizedPnl(realized);
  }

  async function triggerBreach(reason: string) {
    if (breachRef.current || breached) return;
    breachRef.current = true;
    setLocalBreached(true);
    say(`BREACHED: ${reason}`, "breach");
    closeAllPositions("BREACH");
    try {
      await vipFetch(`/api/vip-battle/${battle.id}/breach`, {
        method: "POST",
        body: { userId, reason, mode: "BREACH" },
      });
    } catch {}
    onBreach?.();
  }

  useEffect(() => {
    if (isTimeUp && openTrades.length > 0 && loaded) {
      closeAllPositions("TIMEOUT");
      say("Time up — all open positions closed & locked.", "info");
    }
  }, [isTimeUp, openTrades.length, loaded]);

  useEffect(() => {
    if (breached || !loaded || !canTrade) return;
    const rulesObj = battle.rules_json || {};
    const today = todayStr();
    const todayRealized = closedTrades.reduce((acc, t) => {
      if (!t.closedAt) return acc;
      return new Date(t.closedAt).toDateString() === today ? acc + Number(t.realizedPnl || 0) : acc;
    }, 0);
    const floating = account.floatingPnl;
    const dailyLoss = Math.max(0, -(todayRealized + floating));
    const base = Number(battle.starting_capital_inr) || 1000;
    const floatingLossPct = base > 0 ? Math.max(0, (-floating / base) * 100) : 0;
    const ddPct = peakEquity > 0 ? Math.max(0, ((peakEquity - account.equity) / peakEquity) * 100) : 0;

    const marginLevel = account.usedMargin > 0 ? (account.equity / account.usedMargin) * 100 : null;
    if (openTrades.length > 0 && (account.equity <= 0 || (marginLevel !== null && marginLevel <= 50))) {
      say(`MARGIN STOP-OUT — margin level ${marginLevel ? marginLevel.toFixed(1) : 0}%`, "breach");
      closeAllPositions("MARGIN STOP-OUT");
      if (account.equity <= 0) void triggerBreach("Equity zero — stop out");
      return;
    }

    if (isRuleEnabled(rulesObj as any, "maxDailyLossUsd")) {
      const limitUsd = getRuleValue(rulesObj as any, "maxDailyLossUsd");
      if (limitUsd > 0 && dailyLoss >= limitUsd) { void triggerBreach(`Max daily loss $${limitUsd} exceeded`); return; }
    }
    if (isRuleEnabled(rulesObj as any, "maxFloatingLossPct")) {
      const limit = getRuleValue(rulesObj as any, "maxFloatingLossPct");
      if (limit > 0 && floatingLossPct >= limit) { void triggerBreach(`Max floating loss ${limit}% exceeded`); return; }
    }
    if (isRuleEnabled(rulesObj as any, "maxDrawdownFromPeakPct")) {
      const limit = getRuleValue(rulesObj as any, "maxDrawdownFromPeakPct");
      if (limit > 0 && ddPct >= limit) { void triggerBreach(`Max drawdown ${limit}% exceeded`); return; }
    }
    if (isRuleEnabled(rulesObj as any, "dailyProfitCapPct")) {
      const limit = getRuleValue(rulesObj as any, "dailyProfitCapPct");
      const todayProfit = Math.max(0, todayRealized + floating);
      const profitPct = base > 0 ? (todayProfit / base) * 100 : 0;
      if (limit > 0 && profitPct >= limit) { void triggerBreach(`Daily profit cap ${limit}% exceeded`); return; }
    }
    if (isRuleEnabled(rulesObj as any, "maxConsecutiveLosses")) {
      const limit = getRuleValue(rulesObj as any, "maxConsecutiveLosses");
      if (limit > 0) {
        let cons = 0;
        for (const t of closedTrades) {
          if (Number(t.realizedPnl) < 0) cons++;
          else break;
        }
        if (cons >= limit) { void triggerBreach(`Max consecutive losses ${limit} reached`); return; }
      }
    }
    if (isRuleEnabled(rulesObj as any, "maxTradeHoldMin")) {
      const limitMin = getRuleValue(rulesObj as any, "maxTradeHoldMin");
      if (limitMin > 0) {
        for (const t of openTrades) {
          const heldMin = t.openedAt ? (Date.now() - new Date(t.openedAt).getTime()) / 60000 : 0;
          if (heldMin > limitMin) { void triggerBreach(`Max trade hold ${limitMin} min exceeded`); return; }
        }
      }
    }
  }, [account, openTrades, closedTrades, balance, peakEquity, breached, loaded, battle, canTrade]);

  useEffect(() => {
    if (openTrades.length === 0 || breached) return;
    const toClose: any[] = [];
    for (const t of openTrades) {
      const px = prices[t.symbol];
      if (!px || px <= 0) continue;
      if (t.sl && t.sl > 0) {
        if (t.side === "BUY" && px <= t.sl) toClose.push({ ...t, exitPrice: t.sl, reason: "SL" });
        if (t.side === "SELL" && px >= t.sl) toClose.push({ ...t, exitPrice: t.sl, reason: "SL" });
      }
      if (t.tp && t.tp > 0) {
        if (t.side === "BUY" && px >= t.tp) toClose.push({ ...t, exitPrice: t.tp, reason: "TP" });
        if (t.side === "SELL" && px <= t.tp) toClose.push({ ...t, exitPrice: t.tp, reason: "TP" });
      }
    }
    if (toClose.length === 0) return;
    const ids = new Set(toClose.map((x) => x.id));
    let bal = balance;
    let realized = realizedPnl;
    const newClosed = [...closedTrades];
    for (const t of toClose) {
      const sp = specFor(t.symbol);
      let pnl = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), Number(t.exitPrice), sp.contractSize, Number(t.swap || 0));
      if (pnl < 0 && -pnl > bal) pnl = -bal;
      bal = Number((bal + pnl).toFixed(2));
      realized = Number((realized + pnl).toFixed(2));
      newClosed.unshift({
        ...t,
        exitPrice: Number(t.exitPrice),
        realizedPnl,
        closedAt: new Date().toISOString(),
        reason: t.reason || "AUTO",
      });
    }
    setOpenTrades((prev) => prev.filter((t) => !ids.has(t.id)));
    setClosedTrades(newClosed);
    setBalance(bal);
    setRealizedPnl(realized);
    say(`Auto-closed ${toClose.length} trade(s) on SL/TP`, "ok");
  }, [prices, openTrades, balance, realizedPnl, closedTrades, breached]);

  function placeOrder() {
    if (breached) { say("Account BREACHED — trading disabled", "reject"); return; }
    if (battle.status !== "LIVE") { say("Battle LIVE nahi hai — trading disabled", "reject"); return; }
    if (isTimeUp) { say("Time up — trading locked", "reject"); return; }
    if (!livePrice || livePrice <= 0) { say("Price load ho raha hai...", "info"); return; }
    const l = Number(lot);
    if (!Number.isFinite(l) || l <= 0) { say("Lot valid nahi hai", "reject"); return; }

    const rulesObj = battle.rules_json || {};
    const sl = slInput.trim() ? Number(slInput) : null;
    const tp = tpInput.trim() ? Number(tpInput) : null;

    // ─── Trade-level rules → REJECT (breach NAHI) ───
    const nowMs = Date.now();
    recentOrderTimesRef.current = recentOrderTimesRef.current.filter((t) => nowMs - t < 5000);
    recentOrderTimesRef.current.push(nowMs);

    if (isRuleEnabled(rulesObj as any, "noEaAlgo") && recentOrderTimesRef.current.length > 8) {
      say("REJECTED: No EA / Algo — rapid orders detected", "reject"); return;
    }
    if (isRuleEnabled(rulesObj as any, "noCopySignal") && recentOrderTimesRef.current.length > 4 && recentOrderTimesRef.current.slice(-2).every((t, i, arr) => i > 0 && arr[1] - arr[0] < 400)) {
      say("REJECTED: No Copy / Signal — mirrored timing", "reject"); return;
    }
    if (isRuleEnabled(rulesObj as any, "mandatorySl") && !sl) {
      say("REJECTED: Mandatory Stop Loss required", "reject"); return;
    }
    if (isRuleEnabled(rulesObj as any, "mandatoryTp") && !tp) {
      say("REJECTED: Mandatory Take Profit required", "reject"); return;
    }
    if (isRuleEnabled(rulesObj as any, "maxLotSize")) {
      const maxL = getRuleValue(rulesObj as any, "maxLotSize");
      if (maxL > 0 && l > maxL) { say(`REJECTED: Max lot size $${maxL} exceeded`, "reject"); return; }
    }
    if (isRuleEnabled(rulesObj as any, "maxOpenPositions")) {
      const maxPos = getRuleValue(rulesObj as any, "maxOpenPositions");
      if (maxPos > 0 && openTrades.length >= maxPos) { say(`REJECTED: Max open positions ${maxPos}`, "reject"); return; }
    }
    if (isRuleEnabled(rulesObj as any, "maxTotalLot")) {
      const maxTotalLot = getRuleValue(rulesObj as any, "maxTotalLot");
      const sumLot = openTrades.reduce((a, t) => a + Number(t.lotSize || 0), 0) + l;
      if (maxTotalLot > 0 && sumLot > maxTotalLot) { say(`REJECTED: Max total lot ${maxTotalLot}`, "reject"); return; }
    }
    if (isRuleEnabled(rulesObj as any, "noHedging")) {
      const opp = openTrades.some((t) => t.symbol === symbol && t.side !== side);
      if (opp) { say("REJECTED: No Hedging — opposite trade already open", "reject"); return; }
    }
    if (isRuleEnabled(rulesObj as any, "noMartingale")) {
      const losingSame = openTrades.some((t) => {
        if (t.symbol !== symbol || t.side !== side) return false;
        const px = prices[t.symbol] || livePrice;
        const sp = specFor(t.symbol);
        const pnl = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, 0);
        return pnl < 0 && l >= Number(t.lotSize || 0);
      });
      if (losingSame) { say("REJECTED: No Martingale / Grid — averaging down detected", "reject"); return; }
    }
    if (isRuleEnabled(rulesObj as any, "maxTotalTrades")) {
      const maxTotal = getRuleValue(rulesObj as any, "maxTotalTrades");
      if (maxTotal > 0 && openTrades.length + closedTrades.length >= maxTotal) { say(`REJECTED: Max total trades ${maxTotal}`, "reject"); return; }
    }
    if (isRuleEnabled(rulesObj as any, "maxDailyTrades")) {
      const maxDaily = getRuleValue(rulesObj as any, "maxDailyTrades");
      const today = todayStr();
      const todayCount =
        closedTrades.filter((t) => t.closedAt && new Date(t.closedAt).toDateString() === today).length +
        openTrades.filter((t) => t.openedAt && new Date(t.openedAt).toDateString() === today).length;
      if (maxDaily > 0 && todayCount >= maxDaily) { say(`REJECTED: Max daily trades ${maxDaily}`, "reject"); return; }
    }
    if (isRuleEnabled(rulesObj as any, "maxRiskPerTradePct")) {
      const limitPct = getRuleValue(rulesObj as any, "maxRiskPerTradePct");
      if (!sl) { say("REJECTED: Max risk rule needs SL", "reject"); return; }
      const riskUsd = Math.abs(livePrice - sl) * l * spec.contractSize;
      const riskPct = account.equity > 0 ? (riskUsd / account.equity) * 100 : 100;
      if (limitPct > 0 && riskPct > limitPct) { say(`REJECTED: Risk ${riskPct.toFixed(2)}% > max ${limitPct}%`, "reject"); return; }
    }

    // Broker margin check (always reject)
    const requiredMargin = Number(computeTradeMargin(livePrice, l, leverage, spec.contractSize).toFixed(2));
    if (account.equity <= 0) { say("Equity zero — trading blocked", "reject"); return; }
    if (requiredMargin > account.freeMargin) {
      say(`REJECTED: Insufficient margin. Need $${requiredMargin}, Free $${account.freeMargin}`, "reject"); return;
    }

    const newTrade = {
      id: `vip-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      symbol, side,
      lotSize: l, entryPrice: livePrice, leverage, swap: 0,
      requiredMargin, sl, tp,
      openedAt: new Date().toISOString(),
    };
    setOpenTrades((prev) => [newTrade, ...prev]);
    say(`${side} ${l} lot @ $${livePrice} | Margin $${requiredMargin}`, "ok");
    setSlInput("");
    setTpInput("");
  }

  function closeTrade(id: string) {
    if (breached) return;
    const t = openTrades.find((x) => x.id === id);
    if (!t) return;
    const rulesObj = battle.rules_json || {};
    const heldSec = t.openedAt ? (Date.now() - new Date(t.openedAt).getTime()) / 1000 : 0;

    if (isRuleEnabled(rulesObj as any, "minScalpingHoldSec")) {
      const minSec = getRuleValue(rulesObj as any, "minScalpingHoldSec");
      if (minSec > 0 && heldSec < minSec) { say(`Close REJECTED: min hold ${minSec}s (held ${Math.floor(heldSec)}s)`, "reject"); return; }
    }
    if (isRuleEnabled(rulesObj as any, "minTradeDurationSec")) {
      const minSec = getRuleValue(rulesObj as any, "minTradeDurationSec");
      if (minSec > 0 && heldSec < minSec) { say(`Close REJECTED: min duration ${minSec}s`, "reject"); return; }
    }

    const px = prices[t.symbol] || t.entryPrice;
    const sp = specFor(t.symbol);
    let pnl = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
    if (pnl < 0 && -pnl > balance) pnl = -balance;
    setOpenTrades((prev) => prev.filter((x) => x.id !== id));
    setBalance((b) => Math.max(0, Number((b + pnl).toFixed(2))));
    setRealizedPnl((r) => Number((r + pnl).toFixed(2)));
    setClosedTrades((prev) => [{
      ...t,
      exitPrice: px,
      realizedPnl: pnl,
      closedAt: new Date().toISOString(),
      reason: "MANUAL",
    }, ...prev]);
    say(`Closed: PnL ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`, "ok");
  }

  function modifyTrade(id: string, newSl: number | null, newTp: number | null) {
    const t = openTrades.find((x) => x.id === id);
    if (!t) return;
    const rulesObj = battle.rules_json || {};

    if (isRuleEnabled(rulesObj as any, "mandatorySl") && !newSl) { say("REJECTED: SL required by rule", "reject"); return; }
    if (isRuleEnabled(rulesObj as any, "mandatoryTp") && !newTp) { say("REJECTED: TP required by rule", "reject"); return; }
    if (isRuleEnabled(rulesObj as any, "maxRiskPerTradePct") && newSl) {
      const limitPct = getRuleValue(rulesObj as any, "maxRiskPerTradePct");
      const sp = specFor(t.symbol);
      const riskUsd = Math.abs(Number(t.entryPrice) - newSl) * Number(t.lotSize) * sp.contractSize;
      const riskPct = account.equity > 0 ? (riskUsd / account.equity) * 100 : 100;
      if (limitPct > 0 && riskPct > limitPct) { say(`REJECTED: New SL risk ${riskPct.toFixed(2)}% > max ${limitPct}%`, "reject"); return; }
    }

    setOpenTrades((prev) => prev.map((x) => x.id === id ? {
      ...x,
      sl: newSl,
      tp: newTp,
      modifications: [...(x.modifications || []), { ts: new Date().toISOString(), sl: newSl, tp: newTp }],
    } : x));
    say(`Trade modified: SL ${newSl ?? "—"} / TP ${newTp ?? "—"}`, "ok");
    setModifyTradeId(null);
  }

  function partialCloseTrade(id: string, percent: number) {
    const t = openTrades.find((x) => x.id === id);
    if (!t) return;
    const pct = Math.max(10, Math.min(90, percent)) / 100;
    const originalLot = Number(t.lotSize);
    const closeLot = Number((originalLot * pct).toFixed(4));
    const remainingLot = Number((originalLot - closeLot).toFixed(4));
    if (closeLot <= 0 || remainingLot < 0.001) { say("Partial close invalid — lot too small", "reject"); return; }

    const px = prices[t.symbol] || livePrice || t.entryPrice;
    const sp = specFor(t.symbol);
    let pnl = calcPositionPnl(t.side, closeLot, Number(t.entryPrice), px, sp.contractSize, 0);
    if (pnl < 0 && -pnl > balance) pnl = -balance;

    setOpenTrades((prev) => prev.map((x) => x.id === id ? {
      ...x,
      lotSize: remainingLot,
      requiredMargin: Number((Number(x.requiredMargin) * (remainingLot / originalLot)).toFixed(2)),
    } : x));
    setBalance((b) => Math.max(0, Number((b + pnl).toFixed(2))));
    setRealizedPnl((r) => Number((r + pnl).toFixed(2)));
    setClosedTrades((prev) => [{
      ...t,
      id: `partial-${t.id}-${Date.now()}`,
      lotSize: closeLot,
      exitPrice: px,
      realizedPnl: pnl,
      closedAt: new Date().toISOString(),
      reason: `PARTIAL ${Math.round(pct * 100)}%`,
    }, ...prev]);
    say(`Partial close ${Math.round(pct * 100)}% (${closeLot} lot): ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`, "ok");
    setModifyTradeId(null);
  }

  function breakEvenTrade(id: string) {
    const t = openTrades.find((x) => x.id === id);
    if (!t) return;
    const bePrice = Number(t.entryPrice);
    setOpenTrades((prev) => prev.map((x) => x.id === id ? {
      ...x,
      sl: bePrice,
      modifications: [...(x.modifications || []), { ts: new Date().toISOString(), sl: bePrice, tp: x.tp, type: "BREAK_EVEN" }],
    } : x));
    say(`SL moved to break even ($${bePrice})`, "ok");
    setModifyTradeId(null);
  }

  function reverseTrade(id: string) {
    const t = openTrades.find((x) => x.id === id);
    if (!t) return;
    const px = prices[t.symbol] || livePrice || t.entryPrice;
    const sp = specFor(t.symbol);
    let pnl = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
    if (pnl < 0 && -pnl > balance) pnl = -balance;

    setOpenTrades((prev) => prev.filter((x) => x.id !== id));
    setBalance((b) => Math.max(0, Number((b + pnl).toFixed(2))));
    setRealizedPnl((r) => Number((r + pnl).toFixed(2)));
    setClosedTrades((prev) => [{
      ...t,
      exitPrice: px,
      realizedPnl: pnl,
      closedAt: new Date().toISOString(),
      reason: "REVERSE",
    }, ...prev]);

    const newSide: "BUY" | "SELL" = t.side === "BUY" ? "SELL" : "BUY";
    const requiredMargin = Number(computeTradeMargin(px, Number(t.lotSize), leverage, sp.contractSize).toFixed(2));
    const newTrade = {
      id: `vip-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      symbol: t.symbol, side: newSide,
      lotSize: Number(t.lotSize), entryPrice: px, leverage, swap: 0,
      requiredMargin, sl: null, tp: null,
      openedAt: new Date().toISOString(),
    };
    setOpenTrades((prev) => [newTrade, ...prev]);
    say(`Reversed: ${newSide} ${t.lotSize} @ $${px}`, "ok");
    setModifyTradeId(null);
  }

  function calcPnlForPrice(trade: any, targetPrice: number) {
    const sp = specFor(trade.symbol);
    const diff = trade.side === "BUY" ? targetPrice - Number(trade.entryPrice) : Number(trade.entryPrice) - targetPrice;
    return diff * Number(trade.lotSize) * sp.contractSize;
  }

  const slPreview = slInput.trim() && livePrice ? (
    (side === "BUY" ? Number(slInput) - livePrice : livePrice - Number(slInput)) * (Number(lot) || 0) * spec.contractSize
  ) : null;
  const tpPreview = tpInput.trim() && livePrice ? (
    (side === "BUY" ? Number(tpInput) - livePrice : livePrice - Number(tpInput)) * (Number(lot) || 0) * spec.contractSize
  ) : null;
  const rrRatio = slPreview !== null && tpPreview !== null && Math.abs(slPreview) > 0 ? Math.abs(tpPreview / slPreview) : null;

  const chartPositions = openTrades.map((t) => ({
    id: t.id, side: t.side, entryPrice: t.entryPrice, price: prices[t.symbol] || t.entryPrice, lot: t.lotSize,
  }));
  const marginPreview = Number(computeTradeMargin(livePrice || 0, lot || 0, leverage, spec.contractSize).toFixed(2));
  const marginLevelPct = account.usedMargin > 0 ? Number(((account.equity / account.usedMargin) * 100).toFixed(1)) : null;
  const modifyTarget = modifyTradeId ? openTrades.find((t) => t.id === modifyTradeId) : null;

  const msgStyle =
    msgType === "reject"
      ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
      : msgType === "breach"
      ? "border-rose-500/60 bg-rose-500/20 text-rose-200 font-bold"
      : msgType === "ok"
      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
      : "border-slate-700 bg-slate-900 text-slate-300";

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
        <div className="bp-stat-card rounded-xl p-2">
          <div className="text-slate-400 text-[10px]">Balance</div>
          <div className="font-bold text-white font-mono">${balance.toFixed(2)}</div>
        </div>
        <div className="bp-stat-card rounded-xl p-2">
          <div className="text-slate-400 text-[10px]">Equity</div>
          <div className="font-bold text-emerald-400 font-mono">${account.equity.toFixed(2)}</div>
        </div>
        <div className="bp-stat-card rounded-xl p-2">
          <div className="text-slate-400 text-[10px]">Floating PnL</div>
          <div className={account.floatingPnl >= 0 ? "font-bold text-emerald-400 font-mono" : "font-bold text-rose-400 font-mono"}>${account.floatingPnl.toFixed(2)}</div>
        </div>
        <div className="bp-stat-card rounded-xl p-2">
          <div className="text-slate-400 text-[10px]">Used Margin</div>
          <div className="font-bold text-amber-300 font-mono">${account.usedMargin.toFixed(2)}</div>
        </div>
        <div className="bp-stat-card rounded-xl p-2">
          <div className="text-slate-400 text-[10px]">Free Margin</div>
          <div className="font-bold text-sky-300 font-mono">${account.freeMargin.toFixed(2)}</div>
        </div>
        <div className="bp-stat-card rounded-xl p-2">
          <div className="text-slate-400 text-[10px]">Margin Level</div>
          <div className="font-bold text-white font-mono">{marginLevelPct == null ? "—" : `${marginLevelPct}%`}</div>
        </div>
        <div className="bp-stat-card rounded-xl p-2">
          <div className="text-slate-400 text-[10px]">Time Left</div>
          <div className="font-bold text-white font-mono">{fmtTime(remainingSec)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {symbols.map((s) => (
          <button key={s} type="button" onClick={() => setSymbol(s)}
            className={symbol === s ? "rounded-lg bg-amber-400 px-2.5 py-1 font-bold text-slate-950" : "rounded-lg bg-slate-900 px-2.5 py-1 text-slate-300"}>
            {s}
          </button>
        ))}
        <span className="mx-1 text-slate-600">|</span>
        {(["1m", "5m", "15m", "1h"] as TimeframeKey[]).map((t) => (
          <button key={t} type="button" onClick={() => setTf(t)}
            className={tf === t ? "rounded-lg bg-slate-700 px-2 py-1 text-white" : "rounded-lg bg-slate-900 px-2 py-1 text-slate-400"}>
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 space-y-2">
          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-2">
            <LightweightTradingChart
              candles={candles}
              livePrice={livePrice}
              symbol={symbol}
              timeframe={tf}
              height={320}
              slPrice={slInput ? Number(slInput) : null}
              tpPrice={tpInput ? Number(tpInput) : null}
              positions={chartPositions}
            />
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-3">
            <div className="font-bold text-amber-300 mb-2">Open Positions ({openTrades.length})</div>
            {openTrades.length === 0 ? <div className="text-slate-500">Koi open trade nahi.</div> : (
              <div className="space-y-1">
                {openTrades.map((t) => {
                  const px = prices[t.symbol] || t.entryPrice;
                  const sp = specFor(t.symbol);
                  const pnl = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, 0);
                  const slPnl = t.sl ? calcPnlForPrice(t, Number(t.sl)) : null;
                  const tpPnl = t.tp ? calcPnlForPrice(t, Number(t.tp)) : null;
                  return (
                    <div key={t.id} className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <span className={t.side === "BUY" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>{t.side}</span>{" "}
                          <span className="text-white">{t.symbol}</span>{" "}
                          <span className="text-slate-400">{t.lotSize} lot @ ${Number(t.entryPrice).toFixed(2)}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <span className={pnl >= 0 ? "text-emerald-400 font-mono" : "text-rose-400 font-mono"}>
                            PnL: {pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}
                          </span>
                          <button type="button" onClick={() => closeTrade(t.id)} className="rounded bg-rose-600 px-2 py-0.5 text-white">Close</button>
                          <button type="button" onClick={() => setModifyTradeId(t.id)} className="rounded bg-amber-600 px-2 py-0.5 text-white">Modify</button>
                        </span>
                      </div>
                      {(t.sl || t.tp) && (
                        <div className="mt-1 flex flex-wrap gap-2 text-[10px]">
                          {t.sl && (
                            <span className="rounded bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 text-rose-300 font-mono">
                              SL ${t.sl} → {slPnl !== null && (slPnl >= 0 ? "+" : "")}${slPnl?.toFixed(2)}
                            </span>
                          )}
                          {t.tp && (
                            <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-emerald-300 font-mono">
                              TP ${t.tp} → {tpPnl !== null && (tpPnl >= 0 ? "+" : "")}${tpPnl?.toFixed(2)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-3">
            <button type="button" onClick={() => setShowHistory((v) => !v)} className="font-bold text-amber-300">
              {showHistory ? "Hide" : "Show"} Trade History ({closedTrades.length})
            </button>
            {showHistory && (
              <div className="mt-2 space-y-1">
                {closedTrades.length === 0 ? <div className="text-slate-500">Koi closed trade nahi.</div> : closedTrades.slice(0, 50).map((t) => {
                  const opened = t.openedAt ? new Date(t.openedAt) : null;
                  const closed = t.closedAt ? new Date(t.closedAt) : null;
                  const holdSec = opened && closed ? Math.max(0, Math.floor((closed.getTime() - opened.getTime()) / 1000)) : 0;
                  const holdStr = holdSec >= 3600 ? `${Math.floor(holdSec / 3600)}h ${Math.floor((holdSec % 3600) / 60)}m`
                    : holdSec >= 60 ? `${Math.floor(holdSec / 60)}m ${holdSec % 60}s` : `${holdSec}s`;
                  const rp = Number(t.realizedPnl || 0);
                  return (
                    <div key={t.id} className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <span className={t.side === "BUY" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>{t.side}</span>{" "}
                          <span className="text-white">{t.symbol}</span>{" "}
                          <span className="text-slate-400">{t.lotSize} lot</span>{" "}
                          {t.sl ? <span className="text-rose-300 text-[10px]">SL:{t.sl}</span> : null}{" "}
                          {t.tp ? <span className="text-emerald-300 text-[10px]">TP:{t.tp}</span> : null}
                          <span className="ml-1 text-[10px] text-slate-500">({t.reason})</span>
                        </span>
                        <span className={rp >= 0 ? "text-emerald-400 font-mono" : "text-rose-400 font-mono"}>
                          {rp >= 0 ? "+" : ""}${rp.toFixed(2)}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        ${Number(t.entryPrice).toFixed(2)} → ${Number(t.exitPrice).toFixed(2)} · Open: {opened?.toLocaleTimeString() || "—"} · Close: {closed?.toLocaleTimeString() || "—"} · Hold: {holdStr}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-800 bg-[#0d1320] p-3 space-y-2">
            <div className="font-bold text-amber-300">Place Order — Leverage {leverage}x</div>
            {breached && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-rose-300">
                Account BREACHED — trading disabled.
              </div>
            )}
            {isTimeUp && !breached && (
              <div className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1.5 text-amber-200 font-bold">
                TIME UP — Trading Locked. Final Rank Locked.
              </div>
            )}
            {!breached && !isTimeUp && battle.status !== "LIVE" && (
              <div className={battle.status === "PAUSED" ? "rounded-lg border-2 border-amber-400/60 bg-amber-400/15 px-3 py-2 text-center font-extrabold text-amber-200" : "rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-rose-300"}>
                {battle.status === "LOBBY" ? "Waiting for admin to START battle." : battle.status === "PAUSED" ? "BATTLE PAUSED — Timer frozen." : `Trading disabled — status: ${battle.status}`}
              </div>
            )}
            {msg && <div className={`rounded-lg border px-2 py-1 ${msgStyle}`}>{msg}</div>}

            <div className="flex gap-2">
              <button type="button" onClick={() => setSide("BUY")}
                className={side === "BUY" ? "flex-1 rounded-lg bg-emerald-400 px-3 py-2 font-extrabold text-slate-950" : "flex-1 rounded-lg bg-slate-900 px-3 py-2 text-slate-300"}>BUY</button>
              <button type="button" onClick={() => setSide("SELL")}
                className={side === "SELL" ? "flex-1 rounded-lg bg-rose-500 px-3 py-2 font-extrabold text-white" : "flex-1 rounded-lg bg-slate-900 px-3 py-2 text-slate-300"}>SELL</button>
            </div>

            <label className="block space-y-1">
              <span className="text-slate-400">Lot Size</span>
              <input type="number" step="0.01" min="0.01" value={lot} onChange={(e) => setLot(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-slate-400">SL</span>
                <input value={slInput} onChange={(e) => setSlInput(e.target.value)} placeholder="optional"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2 py-1.5 text-white" />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">TP</span>
                <input value={tpInput} onChange={(e) => setTpInput(e.target.value)} placeholder="optional"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2 py-1.5 text-white" />
              </label>
            </div>

            {(slPreview !== null || tpPreview !== null) && (
              <div className="rounded-lg border border-slate-700 bg-slate-900/70 px-2 py-1.5 space-y-0.5 text-[10px] font-mono">
                {slPreview !== null && (
                  <div className={slPreview < 0 ? "text-rose-400" : "text-emerald-400"}>
                    SL Hit → {slPreview >= 0 ? "+" : ""}${slPreview.toFixed(2)} ({account.equity > 0 ? ((slPreview / account.equity) * 100).toFixed(2) : "0"}%)
                  </div>
                )}
                {tpPreview !== null && (
                  <div className={tpPreview >= 0 ? "text-emerald-400" : "text-rose-400"}>
                    TP Hit → {tpPreview >= 0 ? "+" : ""}${tpPreview.toFixed(2)}{rrRatio ? ` (R:R 1:${rrRatio.toFixed(2)})` : ""}
                  </div>
                )}
              </div>
            )}

            <div className="text-[11px] text-slate-400 space-y-0.5">
              <div>Live: <span className="text-white font-mono">${livePrice}</span></div>
              <div>Contract Size: <span className="text-white font-mono">{spec.contractSize}</span></div>
              <div>Notional: <span className="text-white font-mono">${((livePrice || 0) * (lot || 0) * spec.contractSize).toFixed(2)}</span></div>
              <div>Margin ({leverage}x): <span className="text-amber-300 font-mono">${marginPreview}</span></div>
              <div className="text-[10px] text-slate-500">Trade rules → REJECT · Capital rules → BREACH</div>
            </div>

            <button type="button" disabled={!canTrade} onClick={placeOrder}
              className="w-full rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-4 py-2 font-extrabold text-slate-950 shadow-lg disabled:opacity-40">
              Place {side} Order
            </button>
          </div>

          {activeRulesList.length > 0 && (
            <div className="rounded-2xl border border-amber-400/30 bg-[#0e1524] p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="font-bold text-amber-300">Active Rules ({activeRulesList.length}/23)</div>
                <div className="flex gap-1 text-[9px]">
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300 font-bold" title="Capital-level rules: breach if violated">BREACH</span>
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300 font-bold" title="Trade-level rules: rejected if violated">REJECT</span>
                </div>
              </div>
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {activeRulesList.map((meta) => {
                  const st = rules[meta.key];
                  const isBreach = BREACH_RULES.has(meta.key);
                  return (
                    <div key={meta.key} className={`rounded-lg border px-2 py-1 text-[10px] ${isBreach ? "border-rose-400/40 bg-rose-500/10" : "border-amber-400/40 bg-amber-500/10"}`}>
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span className={isBreach ? "text-rose-200" : "text-amber-200"}>{meta.label}</span>
                        <div className="flex items-center gap-1.5">
                          {meta.hasValue && st?.value ? <span className="font-mono text-white">{st.value}{meta.unit}</span> : null}
                          <span className={`rounded px-1 text-[8px] font-extrabold ${isBreach ? "bg-rose-500/30 text-rose-200" : "bg-amber-500/30 text-amber-200"}`}>
                            {isBreach ? "BREACH" : "REJECT"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800">Trade rules reject the order. Capital rules breach the account.</div>
            </div>
          )}

          <ChatPanel battleId={battle.id} userId={userId} nickname={nickname} onUserClick={onUserClick} />
        </div>
      </div>

      {modifyTarget && (
        <ModifyTradeModal
          trade={modifyTarget}
          contractSize={specFor(modifyTarget.symbol).contractSize}
          currentPrice={prices[modifyTarget.symbol] || livePrice || modifyTarget.entryPrice}
          equity={account.equity}
          rules={battle.rules_json}
          onSave={(sl, tp) => modifyTrade(modifyTarget.id, sl, tp)}
          onPartialClose={(pct) => partialCloseTrade(modifyTarget.id, pct)}
          onBreakEven={() => breakEvenTrade(modifyTarget.id)}
          onReverse={() => reverseTrade(modifyTarget.id)}
          onClose={() => setModifyTradeId(null)}
        />
      )}
    </div>
  );
}
