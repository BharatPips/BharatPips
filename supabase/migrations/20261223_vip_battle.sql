create table if not exists public.vip_battle_profiles (
  user_id text primary key,
  bio text not null default '',
  battles_played int not null default 0,
  wins int not null default 0,
  best_rank int not null default 999,
  biggest_comeback_pct numeric(8,2) not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.vip_battles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  status text not null default 'LOBBY' check (status in ('LOBBY','LIVE','PAUSED','LOCKING','ENDED')),
  starting_capital_inr numeric(14,2) not null default 100000,
  leverage int not null default 100,
  seat_cap int not null default 25,
  kyc_required boolean not null default true,
  sl_required boolean not null default true,
  sl_grace_sec int not null default 180,
  max_sl_strikes int not null default 3,
  symbols text[] not null default array['BTCUSD','ETHUSD','XAUUSD','XAGUSD'],
  trader_pass_hash text not null,
  spectator_pass_hash text not null,
  pass_version int not null default 1,
  rules_locked boolean not null default false,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.fn_lock_battle_rules()
returns trigger language plpgsql as $$
begin
  if old.status <> 'LOBBY' and (
    new.starting_capital_inr is distinct from old.starting_capital_inr or
    new.leverage is distinct from old.leverage or
    new.symbols is distinct from old.symbols or
    new.sl_grace_sec is distinct from old.sl_grace_sec or
    new.max_sl_strikes is distinct from old.max_sl_strikes
  ) then
    raise exception 'BATTLE_RULES_LOCKED_AFTER_LOBBY';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lock_battle_rules on public.vip_battles;
create trigger trg_lock_battle_rules
before update on public.vip_battles
for each row execute function public.fn_lock_battle_rules();

create table if not exists public.vip_battle_participants (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  nickname text not null,
  role text not null check (role in ('ADMIN','TRADER','SPECTATOR')),
  pass_version int not null default 1,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','BREACHED','ELIMINATED')),
  trading_enabled boolean not null default true,
  balance_inr numeric(14,2) not null default 100000,
  equity_inr numeric(14,2) not null default 100000,
  used_margin_inr numeric(14,2) not null default 0,
  sl_strikes int not null default 0,
  breached_at timestamptz,
  breach_reason text,
  joined_at timestamptz not null default now(),
  unique (battle_id, user_id, role)
);

create table if not exists public.vip_battle_messages (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  sender_user_id text not null,
  sender_nickname text not null,
  sender_role text not null check (sender_role in ('ADMIN','TRADER','SPECTATOR')),
  body text not null check (char_length(trim(body)) between 1 and 400),
  created_at timestamptz not null default now()
);

create table if not exists public.vip_battle_audit_logs (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  actor_user_id text not null,
  action text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.vip_battle_history_archive (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null,
  title text not null,
  user_id text not null,
  nickname text not null,
  final_rank int not null,
  final_equity_inr numeric(14,2) not null,
  return_pct numeric(8,2) not null,
  status text not null,
  settled_at timestamptz not null default now()
);