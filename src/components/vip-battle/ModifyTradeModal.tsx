"use client";

import { useState } from "react";

interface Props {
  trade: any;
  contractSize: number;
  currentPrice: number;
  equity: number;
  rules: any;
  onSave: (sl: number | null, tp: number | null) => void;
  onPartialClose: (percent: number) => void;
  onBreakEven: () => void;
  onReverse: () => void;
  onClose: () => void;
}

export function ModifyTradeModal({ trade, contractSize, currentPrice, equity, rules, onSave, onPartialClose, onBreakEven, onReverse, onClose }: Props) {
  const [sl, setSl] = useState<string>(trade.sl ? String(trade.sl) : "");
  const [tp, setTp] = useState<string>(trade.tp ? String(trade.tp) : "");
  const [partial, setPartial] = useState<number>(50);

  const entry = Number(trade.entryPrice);
  const lot = Number(trade.lotSize);
  const side = trade.side;

  const calcPnl = (targetPrice: number) => {
    const diff = side === "BUY" ? targetPrice - entry : entry - targetPrice;
    return Number((diff * lot * contractSize).toFixed(2));
  };

  const slNum = sl.trim() ? Number(sl) : null;
  const tpNum = tp.trim() ? Number(tp) : null;
  const slPnl = slNum !== null ? calcPnl(slNum) : null;
  const tpPnl = tpNum !== null ? calcPnl(tpNum) : null;
  const rr = slPnl !== null && tpPnl !== null && Math.abs(slPnl) > 0 ? Math.abs(tpPnl / slPnl) : null;

  const handleSave = () => {
    const rulesObj = rules || {};
    if (rulesObj.mandatorySl?.enabled && !slNum) { alert("SL required by rule"); return; }
    if (rulesObj.mandatoryTp?.enabled && !tpNum) { alert("TP required by rule"); return; }
    onSave(slNum, tpNum);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div className="w-full max-w-md space-y-3 rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#101829] to-[#090d16] p-5 text-xs shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="font-extrabold text-white text-sm">Modify Trade</div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg">✕</button>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-1">
          <div className="flex items-center gap-2">
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${side === "BUY" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>{side}</span>
            <span className="text-white font-bold">{trade.symbol}</span>
            <span className="text-slate-400">{lot} lot @ ${entry.toFixed(2)}</span>
          </div>
          <div className="text-[11px] text-slate-400">Current: <span className="text-white font-mono">${currentPrice.toFixed(2)}</span> · Equity: <span className="text-white font-mono">${equity.toFixed(2)}</span></div>
        </div>

        <label className="block space-y-1">
          <span className="text-slate-400">Stop Loss (SL)</span>
          <input type="number" step="any" value={sl} onChange={(e) => setSl(e.target.value)} placeholder="optional"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white font-mono" />
          {slPnl !== null && (
            <div className={`text-[10px] font-mono ${slPnl < 0 ? "text-rose-400" : "text-emerald-400"}`}>
              SL Hit → {slPnl >= 0 ? "+" : ""}${slPnl.toFixed(2)} ({equity > 0 ? ((slPnl / equity) * 100).toFixed(2) : "0"}%)
            </div>
          )}
        </label>

        <label className="block space-y-1">
          <span className="text-slate-400">Take Profit (TP)</span>
          <input type="number" step="any" value={tp} onChange={(e) => setTp(e.target.value)} placeholder="optional"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white font-mono" />
          {tpPnl !== null && (
            <div className={`text-[10px] font-mono ${tpPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              TP Hit → {tpPnl >= 0 ? "+" : ""}${tpPnl.toFixed(2)}{rr ? ` (R:R 1:${rr.toFixed(2)})` : ""}
            </div>
          )}
        </label>

        <div className="space-y-1 pt-2 border-t border-slate-800">
          <div className="text-slate-400 font-bold text-[11px]">Quick Actions</div>
          <div className="flex gap-2">
            <button onClick={onBreakEven} className="flex-1 rounded-lg bg-slate-800 px-2 py-1.5 text-slate-200 font-bold hover:bg-slate-700">
              Break Even
            </button>
            <button onClick={onReverse} className="flex-1 rounded-lg bg-amber-600 px-2 py-1.5 text-white font-bold hover:bg-amber-500">
              Reverse
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 font-bold text-[11px]">Partial Close</span>
            <span className="text-white font-mono font-bold">{partial}%</span>
          </div>
          <input type="range" min="10" max="90" step="10" value={partial} onChange={(e) => setPartial(Number(e.target.value))} className="w-full" />
          <div className="text-[10px] text-slate-500">Close {lot * (partial / 100)} lot · keep {lot * ((100 - partial) / 100)} lot open</div>
          <button onClick={() => onPartialClose(partial)} className="w-full rounded-lg bg-rose-600 px-2 py-1.5 text-white font-bold hover:bg-rose-500">
            Close {partial}% Now
          </button>
        </div>

        <div className="flex gap-2 pt-2 border-t border-slate-800">
          <button onClick={handleSave} className="flex-1 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2 font-extrabold text-slate-950">
            Save SL/TP
          </button>
          <button onClick={onClose} className="rounded-xl bg-slate-800 px-4 py-2 text-slate-300">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
