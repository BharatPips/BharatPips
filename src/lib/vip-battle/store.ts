import fs from "fs";
import path from "path";
import { createDefaultVipRules, type VipRulesMap } from "@/lib/vip-battle/rules";
import { hashPasscode } from "@/lib/vip-battle/security";

export type BattleLifecycle = "LOBBY" | "LIVE" | "PAUSED" | "LOCKING" | "ENDED";
export type BattleVisibility = "ADMIN" | "APP" | "BOTH";

export interface VipBattleRecord {
  id: string;
  title: string;
  tier: "BEGINNER" | "PRO" | "ELITE";
  mode: "SIMPLE" | "PRO_DD";
  visibility: BattleVisibility;
  status: BattleLifecycle;
  starting_capital_inr: number;
  leverage: number;
  duration_seconds: number;
  remaining_seconds: number;
  paused_remaining_sec: number | null;
  trader_seat_cap: number;
  spectator_seat_cap: number;
  require_approval: boolean;
  allowed_symbols: string[];
  rules_json: VipRulesMap;
  trader_pass_hash: string;
  spectator_pass_hash: string;
  pass_version: number;
  rules_locked: boolean;
  starts_at: string | null;
  ends_at: string | null;
  ended_at: string | null;
  settled_at: string | null;
  archived_at: string | null;
  created_by: string;
  created_at: string;
}

export interface VipJoinRequest {
  id: string;
  battle_id: string;
  user_id: string;
  nickname: string;
  role: "TRADER" | "SPECTATOR";
  status: "PENDING" | "APPROVED" | "REJECTED";
  created_at: string;
}

const g = globalThis as typeof globalThis & {
  __vipBattleV2Store?: {
    battles: VipBattleRecord[];
    requests: VipJoinRequest[];

};
  __vipBattleHydrated?: boolean;
};

if (!g.__vipBattleV2Store) {
  g.__vipBattleV2Store = { battles: [], requests: [] };
}


const STORE_FILE = path.join(process.cwd(), ".next", "vip-battle-store.json");

function readDiskStore() {
  try {
    if (!fs.existsSync(STORE_FILE)) return null;
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.battles) && Array.isArray(parsed.requests)) {
      return parsed;
    }
  } catch {}
  return null;
}

function writeDiskStore(store: unknown) {
  try {
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {}
}

export function getVipStore() {
  if (!g.__vipBattleV2Store) {
    g.__vipBattleV2Store = { battles: [], requests: [] };
  }
  if (!g.__vipBattleHydrated) {
    g.__vipBattleHydrated = true;
    const disk = readDiskStore();
    if (disk && Array.isArray(disk.battles) && disk.battles.length > 0) {
      g.__vipBattleV2Store.battles = disk.battles;
      if (Array.isArray(disk.requests)) {
        g.__vipBattleV2Store.requests = disk.requests;
      }
    }
  }
  return g.__vipBattleV2Store!;
}

export function createBattleRecord(input: {
  title: string;
  tier?: "BEGINNER" | "PRO" | "ELITE";
  mode?: "SIMPLE" | "PRO_DD";
  visibility?: BattleVisibility;
  starting_capital_inr?: number;
  leverage?: number;
  duration_seconds?: number;
  trader_seat_cap?: number;
  spectator_seat_cap?: number;
  require_approval?: boolean;
  allowed_symbols?: string[];
  rules_json?: Partial<VipRulesMap>;
  trader_pass: string;
  spectator_pass: string;
  created_by: string;
}): VipBattleRecord {
  const lev = Math.max(1, Math.min(2000, Number(input.leverage ?? 100) || 100));
  const dur = Math.max(60, Number(input.duration_seconds ?? 7200) || 7200);
  const nowIso = new Date().toISOString();
  const record: VipBattleRecord = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    tier: input.tier ?? "PRO",
    mode: input.mode ?? "PRO_DD",
    visibility: input.visibility ?? "BOTH",
    status: "LOBBY",
    starting_capital_inr: Math.max(1000, Number(input.starting_capital_inr ?? 100000) || 100000),
    leverage: lev,
    duration_seconds: dur,
    remaining_seconds: dur,
    paused_remaining_sec: null,
    trader_seat_cap: Math.max(1, Number(input.trader_seat_cap ?? 25) || 25),
    spectator_seat_cap: Math.max(1, Number(input.spectator_seat_cap ?? 200) || 200),
    require_approval: input.require_approval ?? true,
    allowed_symbols:
      Array.isArray(input.allowed_symbols) && input.allowed_symbols.length > 0
        ? input.allowed_symbols
        : ["XAUUSD", "BTCUSDT", "ETHUSDT", "EURUSD"],
    rules_json: { ...createDefaultVipRules(), ...(input.rules_json ?? {}) },
    trader_pass_hash: hashPasscode(input.trader_pass),
    spectator_pass_hash: hashPasscode(input.spectator_pass),
    pass_version: 1,
    rules_locked: false,
    starts_at: null,
    ends_at: null,
    ended_at: null,
    settled_at: null,
    archived_at: null,
    created_by: input.created_by,
    created_at: nowIso,
  };
  getVipStore().battles.unshift(record);
  return record;
}
export function persistVipStore() { writeDiskStore(getVipStore()); }



// VIP_SUPABASE_SYNC_V2
const SB_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

async function syncStoreToSupabase(snapshot: { battles: unknown[]; requests: unknown[] }) {
  if (!SB_URL || !SB_KEY) return;
  try {
    const res = await fetch(`${SB_URL}/rest/v1/vip_battle_store?on_conflict=id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SB_KEY,
        Authorization: `Bearer ${SB_KEY}`,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify([{
        id: "default",
        payload: snapshot,
        updated_at: new Date().toISOString(),
      }]),
    });
    if (!res.ok) {
      await fetch(`${SB_URL}/rest/v1/vip_battle_store?id=eq.default`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          apikey: SB_KEY,
          Authorization: `Bearer ${SB_KEY}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify({ payload: snapshot, updated_at: new Date().toISOString() }),
      });
    }
  } catch {}
}

export async function hydrateVipStoreFromSupabase() {
  if (!SB_URL || !SB_KEY) return;
  try {
    const res = await fetch(`${SB_URL}/rest/v1/vip_battle_store?id=eq.default&select=payload`, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = await res.json();
    const payload = rows?.[0]?.payload;
    if (payload && Array.isArray(payload.battles)) {
      const gStore = getVipStore();
      gStore.battles = payload.battles as typeof gStore.battles;
      gStore.requests = Array.isArray(payload.requests) ? (payload.requests as typeof gStore.requests) : [];
      writeDiskStore(gStore);
    }
  } catch {}
}
