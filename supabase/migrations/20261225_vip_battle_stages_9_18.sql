-- BHARATPIPS VIP BATTLE - STAGES 9 TO 18 EXTENSION SQL
-- Run AFTER 20261225_vip_battle_v2.sql in Supabase SQL Editor

-- Stage 9: Passcode attempts, rate-limit lockouts & session revocations
create table if not exists public.vip_battle_pass_attempts (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  ip_hash text not null,
  role text not null check (role in ('TRADER','SPECTATOR')),
  failed_count int not null default 0,
  locked_until timestamptz,
  last_attempt_at timestamptz not null default now(),
  unique (battle_id, user_id, ip_hash, role)
);

create table if not exists public.vip_battle_revocations (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  pass_version int not null default 1,
  revoked_by text not null,
  reason text not null,
  revoked_at timestamptz not null default now()
);

-- Stage 10: Prize pool & settlement payout tracking
create table if not exists public.vip_battle_payouts (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  final_rank int not null,
  payout_inr numeric(14,2) not null check (payout_inr >= 0),
  status text not null default 'PENDING' check (status in ('PENDING','PAID','HELD','REFUNDED')),
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

-- Stage 11: Worker heartbeats & drift reconciliation logs
create table if not exists public.vip_battle_worker_runs (
  id uuid primary key default gen_random_uuid(),
  job_name text not null,
  battle_id uuid references public.vip_battles(id) on delete set null,
  drift_detected boolean not null default false,
  details jsonb not null default '{}'::jsonb,
  ran_at timestamptz not null default now()
);

-- Stage 12 & 17: Moderation bans & operator RBAC
create table if not exists public.vip_battle_bans (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid references public.vip_battles(id) on delete cascade,
  user_id text not null,
  ban_type text not null check (ban_type in ('MUTE_CHAT','TEMP_BAN','PERM_BAN')),
  reason text not null,
  expires_at timestamptz,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.vip_battle_operators (
  user_id text primary key,
  role text not null check (role in ('OWNER','MODERATOR','READ_ONLY')),
  active boolean not null default true,
  granted_by text not null,
  created_at timestamptz not null default now()
);

-- Stage 13: Market tick snapshots & staleness guard
create table if not exists public.vip_battle_ticks (
  symbol text primary key,
  bid numeric(18,6) not null,
  ask numeric(18,6) not null,
  source text not null default 'PRIMARY',
  is_stale boolean not null default false,
  tick_ts timestamptz not null default now()
);

-- Stage 14: Transactional outbox for alerts & webhooks
create table if not exists public.vip_battle_outbox (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid references public.vip_battles(id) on delete cascade,
  event_type text not null,
  channel text not null check (channel in ('IN_APP','TELEGRAM','DISCORD','EMAIL')),
  dedup_key text not null unique,
  payload jsonb not null default '{}'::jsonb,
  attempts int not null default 0,
  next_retry_at timestamptz not null default now(),
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

-- Stage 15: Trader analytics & cross-battle profiling
create table if not exists public.vip_battle_trader_profiles (
  user_id text primary key,
  battles_played int not null default 0,
  total_trades int not null default 0,
  win_rate_pct numeric(6,2) not null default 0,
  avg_rr numeric(8,2) not null default 0,
  max_drawdown_pct numeric(6,2) not null default 0,
  consistency_score numeric(6,2) not null default 0,
  updated_at timestamptz not null default now()
);

-- Stage 16: Disputes & appeals with frozen evidence snapshot
create table if not exists public.vip_battle_appeals (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  appeal_reason text not null,
  evidence_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'OPEN' check (status in ('OPEN','UPHELD','REVERSED','ADJUSTED')),
  resolution_reason text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Stage 18: Async export jobs & GDPR/PII anonymization RPC
create table if not exists public.vip_battle_exports (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  format text not null check (format in ('CSV','JSON')),
  status text not null default 'QUEUED' check (status in ('QUEUED','READY','FAILED')),
  storage_path text,
  requested_by text not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.vip_battle_pass_attempts enable row level security;
alter table public.vip_battle_revocations enable row level security;
alter table public.vip_battle_payouts enable row level security;
alter table public.vip_battle_worker_runs enable row level security;
alter table public.vip_battle_bans enable row level security;
alter table public.vip_battle_operators enable row level security;
alter table public.vip_battle_ticks enable row level security;
alter table public.vip_battle_outbox enable row level security;
alter table public.vip_battle_trader_profiles enable row level security;
alter table public.vip_battle_appeals enable row level security;
alter table public.vip_battle_exports enable row level security;

create or replace function public.anonymize_vip_trader(p_user_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.vip_battle_participants set nickname = 'Deleted Trader' where user_id = p_user_id;
  update public.vip_battle_history set nickname = 'Deleted Trader' where user_id = p_user_id;
  update public.vip_battle_messages set sender_nickname = 'Deleted Trader' where sender_user_id = p_user_id;
  insert into public.vip_battle_audit_logs (actor_user_id, action, reason, meta)
  values ('SYSTEM', 'ANONYMIZE_USER', 'PII_RETENTION', jsonb_build_object('user_id', p_user_id));
end;
$$;
