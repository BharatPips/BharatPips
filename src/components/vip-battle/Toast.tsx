"use client";

import { useEffect, useState } from "react";

export type ToastType = "info" | "success" | "error";
interface ToastItem { id: number; msg: string; type: ToastType; }

const listeners = new Set<(t: ToastItem) => void>();
let counter = 0;

export function toast(msg: string, type: ToastType = "info") {
  counter += 1;
  const item = { id: counter, msg, type };
  listeners.forEach((l) => l(item));
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handler = (item: ToastItem) => {
      setItems((prev) => [...prev, item]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
      }, 4000);
    };
    listeners.add(handler);
    return () => { listeners.delete(handler); };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] space-y-2 pointer-events-none">
      {items.map((it) => (
        <div
          key={it.id}
          className={`pointer-events-auto rounded-xl border px-4 py-2 text-xs font-bold shadow-2xl backdrop-blur ${
            it.type === "error"
              ? "border-rose-500/40 bg-rose-500/20 text-rose-100"
              : it.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-100"
              : "border-amber-400/40 bg-amber-400/20 text-amber-100"
          }`}
        >
          {it.msg}
        </div>
      ))}
    </div>
  );
}
