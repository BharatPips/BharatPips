"use client";

import { useEffect, useRef } from "react";

const CRYPTO_MAP: Record<string, string> = {
  BTCUSDT: "btcusdt",
  BTCUSD: "btcusdt",
  ETHUSDT: "ethusdt",
  ETHUSD: "ethusdt",
  SOLUSDT: "solusdt",
  BNBUSDT: "bnbusdt",
};

export function useBinanceWS(
  symbols: string[],
  onPrice: (sym: string, price: number) => void
) {
  const onPriceRef = useRef(onPrice);
  onPriceRef.current = onPrice;

  const crypto = symbols.map((s) => s.toUpperCase()).filter((s) => Boolean(CRYPTO_MAP[s]));
  const symbolsKey = crypto.sort().join(",");

  useEffect(() => {
    if (!symbolsKey) return;
    const active = symbolsKey.split(",").filter(Boolean);
    if (active.length === 0) return;

    const streamSet = new Set(active.map((s) => `${CRYPTO_MAP[s]}@trade`));
    const streams = [...streamSet].join("/");
    const url = `wss://stream.binance.com:9443/stream?streams=${streams}`;

    let alive = true;
    let ws: WebSocket | null = null;

    try {
      ws = new WebSocket(url);
      ws.onmessage = (e) => {
        if (!alive) return;
        try {
          const data = JSON.parse(e.data);
          const streamName = String(data.stream || "");
          const trade = data.data;
          if (!trade?.p || !streamName) return;
          const binSym = streamName.split("@")[0].toUpperCase();
          const price = parseFloat(trade.p);
          if (!Number.isFinite(price) || price <= 0) return;

          for (const orig of active) {
            if (CRYPTO_MAP[orig]?.toUpperCase() === binSym) {
              onPriceRef.current(orig, price);
            }
          }
        } catch {}
      };
      ws.onerror = () => {};
    } catch {}

    return () => {
      alive = false;
      try { ws?.close(); } catch {}
    };
  }, [symbolsKey]);
}
