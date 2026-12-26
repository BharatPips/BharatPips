-- ============================================
-- VIP Battle normalized schema
-- ============================================

-- 1. Battles
create table if not exists public.vip_battles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  tier text not null default 'PRO' check (tier in ('BEGINNER','PRO','ELITE')),
  mode text not null default 'PRO_DD' check (mode in ('SIMPLE','PRO_DD')),
  visibility text not null default 'BOTH' check (visibility in ('ADMIN','APP','BOTH')),
  status text not null default 'LOBBY' check (status in ('DRAFT','LOBBY','LIVE','PAUSED','LOCKING','SETTLING','ENDED','ARCHIVED','CANCELLED')),
  starting_capital_inr numeric not null default 100000,
  leverage integer not null default 100 check (leverage >= 1 and leverage <= 2000),
  duration_seconds integer not null default 7200,
  remaining_seconds integer not null default 7200,
  paused_remaining_sec integer,
  trader_seat_cap integer not null default 25,
  spectator_seat_cap integer not null default 200,
  require_approval boolean not null default true,
  entry_fee_bp numeric not null default 0,
  allowed_symbols text[] not null default array['XAUUSD','BTCUSDT','ETHUSDT','EURUSD'],
  rules_json jsonb not null default '{}'::jsonb,
  trader_pass_hash text not null,
  spectator_pass_hash text not null,
  pass_version integer not null default 1,
  rules_locked boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  ended_at timestamptz,
  settled_at timestamptz,
  archived_at timestamptz,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vip_battles_status on public.vip_battles(status);
create index if not exists idx_vip_battles_visibility on public.vip_battles(visibility);
create index if not exists idx_vip_battles_created_at on public.vip_battles(created_at desc);

-- 2. Join requests
create table if not exists public.vip_battle_join_requests (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  nickname text not null,
  role text not null check (role in ('TRADER','SPECTATOR')),
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED','CANCELLED')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (battle_id, user_id, role)
);

create index if not exists idx_vip_join_requests_battle on public.vip_battle_join_requests(battle_id);
create index if not exists idx_vip_join_requests_status on public.vip_battle_join_requests(status);
create index if not exists idx_vip_join_requests_user on public.vip_battle_join_requests(user_id);

-- 3. Participants (approved / auto-joined)
create table if not exists public.vip_battle_participants (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  nickname text not null,
  role text not null check (role in ('TRADER','SPECTATOR')),
  status text not null default 'JOINED' check (status in ('JOINED','DISQUALIFIED','REFUNDED')),
  entry_fee_paid numeric not null default 0,
  joined_at timestamptz not null default now(),
  unique (battle_id, user_id)
);

create index if not exists idx_vip_participants_battle on public.vip_battle_participants(battle_id);
create index if not exists idx_vip_participants_user on public.vip_battle_participants(user_id);

-- 4. Leaderboard / rank snapshots
create table if not exists public.vip_battle_snapshots (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  nickname text not null,
  role text not null,
  rank integer not null,
  pnl numeric not null default 0,
  final_balance numeric not null default 0,
  trades_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (battle_id, user_id)
);

create index if not exists idx_vip_snapshots_battle_rank on public.vip_battle_snapshots(battle_id, rank);

-- 5. updated_at trigger
create or replace function public.vip_battles_touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_vip_battles_updated_at on public.vip_battles;
create trigger trg_vip_battles_updated_at
  before update on public.vip_battles
  for each row execute function public.vip_battles_touch_updated_at();

-- 6. Optional: drop old snapshot table
-- drop table if exists public.vip_battle_store;
