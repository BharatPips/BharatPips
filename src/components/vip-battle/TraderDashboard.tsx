"use client";
import { Timer } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LightweightTradingChart from "@/components/LightweightTradingChart";
import { MARKET_SYMBOLS, fetchHistoricalCandles, calcPositionPnl, type TimeframeKey, type CandleBar } from "@/data/marketFeed";
import { computeTradeMargin, DEFAULT_USD_INR } from "@/lib/tradingEngine";
import { isRuleEnabled, getRuleValue, VIP_RULE_METAS } from "@/lib/vip-battle/rules";
import type { VipBattleRow, VipParticipantRow } from "./types";
import { vipFetch } from "./types";
import { ChatPanel } from "./ChatPanel";
import { useBinanceWS } from "@/hooks/useBinanceWS";

interface Props {
  battle: VipBattleRow;
  participant: VipParticipantRow;
  onBreach?: () => void;
  onUserClick?: (bpId: string) => void;
}

const SYNTHETIC: string[] = [];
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
  const symbolRef = useRef(symbol);
  useEffect(() => { symbolRef.current = symbol; }, [symbol]);
  const [tf, setTf] = useState<TimeframeKey>("1m");
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [livePrice, setLivePrice] = useState<number>(0);
  const [prices, setPrices] = useState<Record<string, number>>({});

  const [balance, setBalance] = useState<number>(Number(battle.starting_capital_inr) || 100000);
  const [realizedPnlInr, setRealizedPnlInr] = useState<number>(0);
  const [openTrades, setOpenTrades] = useState<any[]>([]);
  const [closedTrades, setClosedTrades] = useState<any[]>([]);
  const [peakEquity, setPeakEquity] = useState<number>(Number(battle.starting_capital_inr) || 100000);
  const [loaded, setLoaded] = useState(false);

  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [lot, setLot] = useState<number>(0.1);
  const [slInput, setSlInput] = useState<string>("");
  const [tpInput, setTpInput] = useState<string>("");
  const [msg, setMsg] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [tick, setTick] = useState(0);
  const [localBreached, setLocalBreached] = useState(false);

  const syncTimer = useRef<number | null>(null);
  const anchorRef = useRef<number>(0);
  const breachRef = useRef(false);
  const recentOrderTimesRef = useRef<number[]>([]);

  const breached = participant.status === "BREACHED" || localBreached;
  const rules = (battle.rules_json || {}) as Record<string, { enabled?: boolean; value?: number }>;
  const activeRulesList = VIP_RULE_METAS.filter((m) => rules[m.key]?.enabled);
  const spec = useMemo(() => specFor(symbol), [symbol]);
  const leverage = Number(battle.leverage) || 100;

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/trades?accountKey=${encodeURIComponent(accountKey)}`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        const st = data?.state;
        if (st) {
          if (Number.isFinite(Number(st.balance))) setBalance(Number(st.balance));
          if (Number.isFinite(Number(st.realizedPnlInr))) setRealizedPnlInr(Number(st.realizedPnlInr));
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
        if (!SYNTHETIC.includes(mySymbol)) {
          setLivePrice(last.close);
          setPrices((p) => ({ ...p, [mySymbol]: last.close }));
        }
      }
    }, 500);

    return () => { alive = false; clearInterval(t); };
  }, [symbol, tf]);

  // Background fetch for allowed symbols (non-active) so PnL/SL/TP stay live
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
        if (Object.keys(updates).length > 0) {
          setPrices((p) => ({ ...p, ...updates }));
        }
      } catch {}
    };
    fetchBg();
    const t = setInterval(fetchBg, 1000);
    return () => { alive = false; clearInterval(t); };
  }, [symbol, tf, symbols.join(",")]);

  useEffect(() => {
    const t = setInterval(() => {
      setTick((x) => x + 1);
      if (SYNTHETIC.includes(symbol) && anchorRef.current > 0) {
        const now = Date.now();
        const wave =
          Math.sin(now / 4500 + symbol.length * 1.7) * 0.00035 +
          Math.sin(now / 1700) * 0.00015;
        const next = Number((anchorRef.current * (1 + wave)).toFixed(spec.pipSize < 0.01 ? 4 : 2));
        setLivePrice(next);
        setPrices((p) => ({ ...p, [symbol]: next }));
      }
    }, 1000);
    return () => clearInterval(t);
  }, [symbol, spec.pipSize]);

  const remainingSec = useMemo(() => {
    const now = Date.now();
    if (battle.status === "LIVE" && battle.ends_at) return Math.max(0, Math.floor((new Date(battle.ends_at).getTime() - now) / 1000));
    if (battle.status === "PAUSED" && battle.paused_remaining_sec != null) return Number(battle.paused_remaining_sec) || 0;
    if (battle.status === "LOBBY") return Number(battle.duration_seconds) || 0;
    return 0;
  }, [battle.status, battle.ends_at, battle.paused_remaining_sec, battle.duration_seconds, tick]);

  const account = useMemo(() => {
    const usedMargin = openTrades.reduce((acc, t) => acc + Number(t.requiredMargin || 0), 0);
    const floatingPnlInr = openTrades.reduce((acc, t) => {
      const px = prices[t.symbol] || t.entryPrice;
      const sp = specFor(t.symbol);
      const pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
      return acc + pnlUsd * DEFAULT_USD_INR;
    }, 0);
    const equity = Number((balance + floatingPnlInr).toFixed(2));
    const freeMargin = Number((equity - usedMargin).toFixed(2));
    return { usedMargin: Number(usedMargin.toFixed(2)), floatingPnlInr: Number(floatingPnlInr.toFixed(2)), equity, freeMargin };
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
          realizedPnlInr,
          openTrades,
          closedTrades,
          equity: account.equity,
          floatingPnlInr: account.floatingPnlInr,
          usedMargin: account.usedMargin,
          peakEquity,
          prices,
          usdInrRate: DEFAULT_USD_INR,
        }),
      });
    } catch {}
  }, [accountKey, battle.title, balance, realizedPnlInr, openTrades, closedTrades, account, peakEquity, prices]);

  useEffect(() => {
    if (!loaded) return;
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    syncTimer.current = window.setTimeout(() => { void syncNow(); }, 300);
  }, [loaded, syncNow]);

  const isTimeUp = remainingSec <= 0 || ["LOCKING", "ENDED", "ARCHIVED", "CANCELLED"].includes(battle.status);
  const canTrade = battle.status === "LIVE" && !isTimeUp && !breached;

  function closeAllPositions(reason: string) {
    if (openTrades.length === 0) return;
    let bal = balance;
    let realized = realizedPnlInr;
    const newClosed = [...closedTrades];
    for (const t of openTrades) {
      const px = prices[t.symbol] || t.entryPrice;
      const sp = specFor(t.symbol);
      let pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
      let pnlInr = Number((pnlUsd * DEFAULT_USD_INR).toFixed(2));
      if (pnlInr < 0 && -pnlInr > bal) {
        pnlInr = -bal;
        pnlUsd = Number((pnlInr / DEFAULT_USD_INR).toFixed(2));
      }
      bal = Number((bal + pnlInr).toFixed(2));
      realized = Number((realized + pnlInr).toFixed(2));
      newClosed.unshift({
        ...t,
        exitPrice: px,
        realizedPnlUsd: pnlUsd,
        realizedPnlInr: pnlInr,
        closedAt: new Date().toISOString(),
        reason,
      });
    }
    setOpenTrades([]);
    setClosedTrades(newClosed);
    setBalance(bal);
    setRealizedPnlInr(realized);
  }

  async function triggerBreach(reason: string) {
    if (breachRef.current || breached) return;
    breachRef.current = true;
    setLocalBreached(true);
    setMsg(`BREACHED: ${reason}`);
    closeAllPositions("BREACH");
    try {
      await vipFetch(`/api/vip-battle/${battle.id}/breach`, {
        method: "POST",
        body: { userId, reason, mode: "BREACH" },
      });
    } catch {}
    onBreach?.();
  }

  // Timeout auto-close
  useEffect(() => {
    if (isTimeUp && openTrades.length > 0 && loaded) {
      closeAllPositions("TIMEOUT");
      setMsg("Time up — all open positions closed & locked.");
    }
  }, [isTimeUp, openTrades.length, loaded]);

  // Live rules enforcement
  useEffect(() => {
    if (breached || !loaded || !canTrade) return;
    const rules = battle.rules_json || {};
    const today = todayStr();

    const todayRealized = closedTrades.reduce((acc, t) => {
      if (!t.closedAt) return acc;
      return new Date(t.closedAt).toDateString() === today ? acc + Number(t.realizedPnlInr || 0) : acc;
    }, 0);
    const floating = account.floatingPnlInr;
    const dailyLossInr = Math.max(0, -(todayRealized + floating));
    const base = Number(battle.starting_capital_inr) || 100000;
    const floatingLossPct = base > 0 ? Math.max(0, (-floating / base) * 100) : 0;
    const ddPct = peakEquity > 0 ? Math.max(0, ((peakEquity - account.equity) / peakEquity) * 100) : 0;

    // Margin Stop-out (broker mechanic)
    const marginLevel = account.usedMargin > 0 ? (account.equity / account.usedMargin) * 100 : null;
    if (openTrades.length > 0 && (account.equity <= 0 || (marginLevel !== null && marginLevel <= 50))) {
      setMsg(`MARGIN STOP-OUT — margin level ${marginLevel ? marginLevel.toFixed(1) : 0}%`);
      closeAllPositions("MARGIN STOP-OUT");
      if (account.equity <= 0) void triggerBreach("Equity zero — stop out");
      return;
    }

    if (isRuleEnabled(rules as any, "maxDailyLossUsd")) {
      const limitInr = getRuleValue(rules as any, "maxDailyLossUsd") * DEFAULT_USD_INR;
      if (limitInr > 0 && dailyLossInr >= limitInr) {
        void triggerBreach(`Max daily loss exceeded (Rs.${dailyLossInr.toFixed(0)})`);
        return;
      }
    }

    if (isRuleEnabled(rules as any, "maxFloatingLossPct")) {
      const limit = getRuleValue(rules as any, "maxFloatingLossPct");
      if (limit > 0 && floatingLossPct >= limit) {
        void triggerBreach(`Max floating loss ${limit}% exceeded`);
        return;
      }
    }

    if (isRuleEnabled(rules as any, "maxDrawdownFromPeakPct")) {
      const limit = getRuleValue(rules as any, "maxDrawdownFromPeakPct");
      if (limit > 0 && ddPct >= limit) {
        void triggerBreach(`Max drawdown ${limit}% exceeded`);
        return;
      }
    }

    if (isRuleEnabled(rules as any, "dailyProfitCapPct")) {
      const limit = getRuleValue(rules as any, "dailyProfitCapPct");
      const todayProfitInr = Math.max(0, todayRealized + floating);
      const profitPct = base > 0 ? (todayProfitInr / base) * 100 : 0;
      if (limit > 0 && profitPct >= limit) {
        void triggerBreach(`Daily profit cap ${limit}% exceeded`);
        return;
      }
    }

    if (isRuleEnabled(rules as any, "maxConsecutiveLosses")) {
      const limit = getRuleValue(rules as any, "maxConsecutiveLosses");
      if (limit > 0) {
        let cons = 0;
        for (const t of closedTrades) {
          if (Number(t.realizedPnlInr) < 0) cons++;
          else break;
        }
        if (cons >= limit) {
          void triggerBreach(`Max consecutive losses ${limit} reached`);
          return;
        }
      }
    }

    if (isRuleEnabled(rules as any, "maxTradeHoldMin")) {
      const limitMin = getRuleValue(rules as any, "maxTradeHoldMin");
      if (limitMin > 0) {
        for (const t of openTrades) {
          const heldMin = t.openedAt ? (Date.now() - new Date(t.openedAt).getTime()) / 60000 : 0;
          if (heldMin > limitMin) {
            void triggerBreach(`Max trade hold ${limitMin} min exceeded`);
            return;
          }
        }
      }
    }

    if (isRuleEnabled(rules as any, "inactivityLimitDays") && Number(battle.duration_seconds) >= 86400) {
      const limitDays = getRuleValue(rules as any, "inactivityLimitDays");
      const lastAct = [...closedTrades.map((t) => t.closedAt), ...openTrades.map((t) => t.openedAt)].filter(Boolean).sort().pop();
      const refTime = lastAct ? new Date(lastAct).getTime() : new Date(battle.starts_at || battle.created_at).getTime();
      if (limitDays > 0 && (Date.now() - refTime) / 86400000 >= limitDays) {
        void triggerBreach(`Inactivity limit ${limitDays} days exceeded`);
        return;
      }
    }
  }, [account, openTrades, closedTrades, balance, peakEquity, breached, loaded, battle, canTrade]);

  // SL/TP auto-close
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
    let realized = realizedPnlInr;
    const newClosed = [...closedTrades];
    for (const t of toClose) {
      const sp = specFor(t.symbol);
      let pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), Number(t.exitPrice), sp.contractSize, Number(t.swap || 0));
      let pnlInr = Number((pnlUsd * DEFAULT_USD_INR).toFixed(2));
      if (pnlInr < 0 && -pnlInr > bal) {
        pnlInr = -bal;
        pnlUsd = Number((pnlInr / DEFAULT_USD_INR).toFixed(2));
      }
      bal = Number((bal + pnlInr).toFixed(2));
      realized = Number((realized + pnlInr).toFixed(2));
      newClosed.unshift({
        ...t,
        exitPrice: Number(t.exitPrice),
        realizedPnlUsd: pnlUsd,
        realizedPnlInr: pnlInr,
        closedAt: new Date().toISOString(),
        reason: t.reason || "AUTO",
      });
    }
    setOpenTrades((prev) => prev.filter((t) => !ids.has(t.id)));
    setClosedTrades(newClosed);
    setBalance(bal);
    setRealizedPnlInr(realized);
    setMsg(`Auto-closed ${toClose.length} trade(s) on SL/TP`);
  }, [prices, openTrades, balance, realizedPnlInr, closedTrades, breached]);

  function placeOrder() {
    if (breached) { void triggerBreach("Trading while breached"); return; }
    if (battle.status !== "LIVE") { setMsg("Battle LIVE nahi hai — trading disabled."); return; }
    if (isTimeUp) { setMsg("Time up — trading locked."); return; }
    if (!livePrice || livePrice <= 0) { setMsg("Price load ho raha hai..."); return; }
    const l = Number(lot);
    if (!Number.isFinite(l) || l <= 0) { setMsg("Lot valid nahi hai."); return; }

    const rules = battle.rules_json || {};
    const sl = slInput.trim() ? Number(slInput) : null;
    const tp = tpInput.trim() ? Number(tpInput) : null;

    // Bot / Copy rapid-fire detection
    const nowMs = Date.now();
    recentOrderTimesRef.current = recentOrderTimesRef.current.filter((t) => nowMs - t < 5000);
    recentOrderTimesRef.current.push(nowMs);
    if (isRuleEnabled(rules as any, "noEaAlgo") && recentOrderTimesRef.current.length > 8) {
      void triggerBreach("No EA/Algo violated (rapid orders detected)");
      return;
    }
    if (isRuleEnabled(rules as any, "noCopySignal") && recentOrderTimesRef.current.length > 4 && recentOrderTimesRef.current.slice(-2).every((t, i, arr) => i > 0 && arr[1] - arr[0] < 400)) {
      void triggerBreach("No Copy/Signal violated (mirrored timing)");
      return;
    }

    if (isRuleEnabled(rules as any, "mandatorySl") && !sl) { void triggerBreach("Mandatory SL violated"); return; }
    if (isRuleEnabled(rules as any, "mandatoryTp") && !tp) { void triggerBreach("Mandatory TP violated"); return; }
    if (isRuleEnabled(rules as any, "maxLotSize")) {
      const maxL = getRuleValue(rules as any, "maxLotSize");
      if (maxL > 0 && l > maxL) { void triggerBreach(`Max lot size ${maxL} exceeded`); return; }
    }
    if (isRuleEnabled(rules as any, "maxOpenPositions")) {
      const maxPos = getRuleValue(rules as any, "maxOpenPositions");
      if (maxPos > 0 && openTrades.length >= maxPos) { void triggerBreach(`Max open positions ${maxPos} exceeded`); return; }
    }
    if (isRuleEnabled(rules as any, "maxTotalLot")) {
      const maxTotalLot = getRuleValue(rules as any, "maxTotalLot");
      const sumLot = openTrades.reduce((a, t) => a + Number(t.lotSize || 0), 0) + l;
      if (maxTotalLot > 0 && sumLot > maxTotalLot) { void triggerBreach(`Max total lot ${maxTotalLot} exceeded`); return; }
    }
    if (isRuleEnabled(rules as any, "noHedging")) {
      const opp = openTrades.some((t) => t.symbol === symbol && t.side !== side);
      if (opp) { void triggerBreach("No Hedging violated"); return; }
    }
    if (isRuleEnabled(rules as any, "noMartingale")) {
      const losingSame = openTrades.some((t) => {
        if (t.symbol !== symbol || t.side !== side) return false;
        const px = prices[t.symbol] || livePrice;
        const sp = specFor(t.symbol);
        const pnl = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, 0);
        return pnl < 0 && l >= Number(t.lotSize || 0);
      });
      if (losingSame) { void triggerBreach("No Martingale/Grid violated"); return; }
    }
    if (isRuleEnabled(rules as any, "maxTotalTrades")) {
      const maxTotal = getRuleValue(rules as any, "maxTotalTrades");
      if (maxTotal > 0 && openTrades.length + closedTrades.length >= maxTotal) { void triggerBreach(`Max total trades ${maxTotal} exceeded`); return; }
    }
    if (isRuleEnabled(rules as any, "maxDailyTrades")) {
      const maxDaily = getRuleValue(rules as any, "maxDailyTrades");
      const today = todayStr();
      const todayCount =
        closedTrades.filter((t) => t.closedAt && new Date(t.closedAt).toDateString() === today).length +
        openTrades.filter((t) => t.openedAt && new Date(t.openedAt).toDateString() === today).length;
      if (maxDaily > 0 && todayCount >= maxDaily) { void triggerBreach(`Max daily trades ${maxDaily} exceeded`); return; }
    }
    if (isRuleEnabled(rules as any, "maxRiskPerTradePct")) {
      const limitPct = getRuleValue(rules as any, "maxRiskPerTradePct");
      if (!sl) { void triggerBreach("Max risk rule requires SL — violated"); return; }
      const riskUsd = Math.abs(livePrice - sl) * l * spec.contractSize;
      const riskInr = riskUsd * DEFAULT_USD_INR;
      const riskPct = account.equity > 0 ? (riskInr / account.equity) * 100 : 100;
      if (limitPct > 0 && riskPct > limitPct) { void triggerBreach(`Max risk per trade ${limitPct}% exceeded`); return; }
    }

    const marginUsd = computeTradeMargin(livePrice, l, leverage, spec.contractSize);
    const requiredMargin = Number((marginUsd * DEFAULT_USD_INR).toFixed(2));
    if (account.equity <= 0) { setMsg("Equity zero — trading blocked."); return; }
    if (requiredMargin > account.freeMargin) {
      setMsg(`Broker reject: Free margin kam hai. Required Rs.${requiredMargin} / Free Rs.${account.freeMargin}`);
      return;
    }

    const newTrade = {
      id: `vip-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      symbol,
      side,
      lotSize: l,
      entryPrice: livePrice,
      leverage,
      swap: 0,
      requiredMargin,
      sl,
      tp,
      openedAt: new Date().toISOString(),
    };
    setOpenTrades((prev) => [newTrade, ...prev]);
    setMsg(`${side} ${l} lot @ ${livePrice} | Margin Rs.${requiredMargin}`);
    setSlInput("");
    setTpInput("");
  }

  function closeTrade(id: string) {
    if (breached) return;
    const t = openTrades.find((x) => x.id === id);
    if (!t) return;
    const rules = battle.rules_json || {};
    const heldSec = t.openedAt ? (Date.now() - new Date(t.openedAt).getTime()) / 1000 : 0;

    if (isRuleEnabled(rules as any, "minScalpingHoldSec")) {
      const minSec = getRuleValue(rules as any, "minScalpingHoldSec");
      if (minSec > 0 && heldSec < minSec) {
        void triggerBreach(`Min scalping hold ${minSec}s violated`);
        return;
      }
    }
    if (isRuleEnabled(rules as any, "minTradeDurationSec")) {
      const minSec = getRuleValue(rules as any, "minTradeDurationSec");
      if (minSec > 0 && heldSec < minSec) {
        void triggerBreach(`Min trade duration ${minSec}s violated`);
        return;
      }
    }

    const px = prices[t.symbol] || t.entryPrice;
    const sp = specFor(t.symbol);
    let pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, Number(t.swap || 0));
    let pnlInr = Number((pnlUsd * DEFAULT_USD_INR).toFixed(2));
    if (pnlInr < 0 && -pnlInr > balance) {
      pnlInr = -balance;
      pnlUsd = Number((pnlInr / DEFAULT_USD_INR).toFixed(2));
    }
    setOpenTrades((prev) => prev.filter((x) => x.id !== id));
    setBalance((b) => Math.max(0, Number((b + pnlInr).toFixed(2))));
    setRealizedPnlInr((r) => Number((r + pnlInr).toFixed(2)));
    setClosedTrades((prev) => [{
      ...t,
      exitPrice: px,
      realizedPnlUsd: pnlUsd,
      realizedPnlInr: pnlInr,
      closedAt: new Date().toISOString(),
      reason: "MANUAL",
    }, ...prev]);
    setMsg(`Closed: PnL Rs.${pnlInr}`);
  }

  const chartPositions = openTrades.map((t) => ({
    id: t.id, side: t.side, entryPrice: t.entryPrice, price: prices[t.symbol] || livePrice, lot: t.lotSize,
  }));
  useBinanceWS(symbols, (sym, price) => {
    setPrices((prev) => ({ ...prev, [sym]: price }));
    if (sym === symbolRef.current) {
      setLivePrice(price);
      anchorRef.current = price;
    }
  });

  const marginPreview = Number((computeTradeMargin(livePrice || 0, lot || 0, leverage, spec.contractSize) * DEFAULT_USD_INR).toFixed(2));
  const marginLevelPct = account.usedMargin > 0 ? Number(((account.equity / account.usedMargin) * 100).toFixed(1)) : null;

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Balance</div>
          <div className="font-bold text-white">Rs.{balance.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Equity</div>
          <div className="font-bold text-emerald-400">Rs.{account.equity.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Floating PnL</div>
          <div className={account.floatingPnlInr >= 0 ? "font-bold text-emerald-400" : "font-bold text-rose-400"}>Rs.{account.floatingPnlInr}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Used Margin</div>
          <div className="font-bold text-amber-300">Rs.{account.usedMargin}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Free Margin</div>
          <div className="font-bold text-sky-300">Rs.{account.freeMargin}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
          <div className="text-slate-400 text-[10px]">Margin Level</div>
          <div className="font-bold text-white">{marginLevelPct == null ? "—" : `${marginLevelPct}%`}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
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
                  const px = prices[t.symbol] || livePrice || t.entryPrice;
                  const sp = specFor(t.symbol);
                  const pnlUsd = calcPositionPnl(t.side, Number(t.lotSize), Number(t.entryPrice), px, sp.contractSize, 0);
                  const pnlInr = Number((pnlUsd * DEFAULT_USD_INR).toFixed(2));
                  return (
                    <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5">
                      <span>
                        <span className={t.side === "BUY" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>{t.side}</span>{" "}
                        <span className="text-white">{t.symbol}</span>{" "}
                        <span className="text-slate-400">{t.lotSize} lot @ {t.entryPrice}</span>{" "}
                        {t.sl ? <span className="text-rose-300">SL:{t.sl}</span> : null}{" "}
                        {t.tp ? <span className="text-emerald-300">TP:{t.tp}</span> : null}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={pnlInr >= 0 ? "text-emerald-400" : "text-rose-400"}>PnL: Rs.{pnlInr}</span>
                        <button type="button" onClick={() => closeTrade(t.id)} className="rounded bg-rose-600 px-2 py-0.5 text-white">Close</button>
                      </span>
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
                  const holdStr = holdSec >= 3600
                    ? `${Math.floor(holdSec / 3600)}h ${Math.floor((holdSec % 3600) / 60)}m`
                    : holdSec >= 60
                    ? `${Math.floor(holdSec / 60)}m ${holdSec % 60}s`
                    : `${holdSec}s`;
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
                        <span className={Number(t.realizedPnlInr) >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>Rs.{t.realizedPnlInr}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {t.entryPrice} → {t.exitPrice} · Open: {opened?.toLocaleTimeString() || "—"} · Close: {closed?.toLocaleTimeString() || "—"} · Hold: {holdStr}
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
                <Timer className="w-3 h-3 inline" /> TIME UP — Trading Locked. Final Rank Locked.
              </div>
            )}
            {!breached && !isTimeUp && battle.status !== "LIVE" && (
              <div className={battle.status === "PAUSED" ? "rounded-lg border-2 border-amber-400/60 bg-amber-400/15 px-3 py-2 text-center font-extrabold text-amber-200" : "rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-rose-300"}>
                {battle.status === "LOBBY" ? "Waiting for admin to START battle." : battle.status === "PAUSED" ? "BATTLE PAUSED — Timer frozen. Admin resume karega." : `Trading disabled — status: ${battle.status}`}
              </div>
            )}
            {msg && <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-amber-200">{msg}</div>}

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

            <div className="text-[11px] text-slate-400 space-y-0.5">
              <div>Live: <span className="text-white font-mono">{livePrice}</span></div>
              <div>Contract Size: <span className="text-white font-mono">{spec.contractSize}</span></div>
              <div>Notional: <span className="text-white font-mono">${((livePrice || 0) * (lot || 0) * spec.contractSize).toFixed(2)}</span></div>
              <div>Margin ({leverage}x): <span className="text-amber-300">Rs.{marginPreview}</span></div>
              <div className="text-[10px] text-slate-500">Active rule hit = direct BREACH</div>
            </div>

            <button type="button" disabled={!canTrade} onClick={placeOrder}
              className="w-full rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-4 py-2 font-extrabold text-slate-950 shadow-lg disabled:opacity-40">
              Place {side} Order
            </button>
          </div>

          {activeRulesList.length > 0 && (
            <div className="rounded-2xl border border-amber-400/30 bg-[#0e1524] p-3 space-y-1.5">
              <div className="font-bold text-amber-300">Active Rules ({activeRulesList.length}/23)</div>
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {activeRulesList.map((meta) => {
                  const st = rules[meta.key];
                  return (
                    <div key={meta.key} className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-[10px]">
                      <div className="flex items-center justify-between gap-2 font-bold text-emerald-200">
                        <span>{meta.label}</span>
                        {meta.hasValue && st?.value
                          ? <span className="font-mono text-white">{st.value}{meta.unit}</span>
                          : <span className="text-[9px] text-emerald-300/70">ON</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800">Rule hit = direct BREACH</div>
            </div>
          )}

          <ChatPanel battleId={battle.id} userId={userId} nickname={nickname} onUserClick={onUserClick} />
        </div>
      </div>
    </div>
  );
}


