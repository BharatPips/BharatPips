create extension if not exists pgcrypto;

create table if not exists public.vip_battles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  tier text not null default 'PRO' check (tier in ('BEGINNER','PRO','ELITE')),
  mode text not null default 'PRO_DD' check (mode in ('SIMPLE','PRO_DD')),
  visibility text not null default 'BOTH' check (visibility in ('ADMIN','APP','BOTH')),
  status text not null default 'LOBBY' check (status in ('LOBBY','LIVE','PAUSED','LOCKING','ENDED')),
  starting_capital_inr numeric(14,2) not null default 100000,
  leverage int not null default 100 check (leverage between 1 and 2000),
  duration_seconds int not null default 7200 check (duration_seconds >= 60),
  remaining_seconds int not null default 7200,
  paused_remaining_sec int,
  trader_seat_cap int not null default 25 check (trader_seat_cap >= 1),
  spectator_seat_cap int not null default 200 check (spectator_seat_cap >= 1),
  require_approval boolean not null default true,
  allowed_symbols text[] not null default array['XAUUSD','BTCUSDT','ETHUSDT','EURUSD'],
  cost_model_json jsonb not null default '{}'::jsonb,
  rules_json jsonb not null default '{}'::jsonb,
  trader_pass_hash text not null,
  spectator_pass_hash text not null,
  pass_version int not null default 1,
  rules_locked boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  lock_ends_at timestamptz,
  ended_at timestamptz,
  settled_at timestamptz,
  archived_at timestamptz,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vip_pass_distinct check (trader_pass_hash <> spectator_pass_hash)
);

create or replace function public.fn_vip_lock_battle_rules()
returns trigger language plpgsql as Out-Null
begin
  if old.status <> 'LOBBY' and (
    new.starting_capital_inr is distinct from old.starting_capital_inr or
    new.leverage is distinct from old.leverage or
    new.duration_seconds is distinct from old.duration_seconds or
    new.allowed_symbols is distinct from old.allowed_symbols or
    new.cost_model_json is distinct from old.cost_model_json or
    new.rules_json is distinct from old.rules_json
  ) then
    raise exception 'VIP_RULES_LOCKED_AFTER_LOBBY';
  end if;
  new.updated_at := now();
  return new;
end;
Out-Null;

drop trigger if exists trg_vip_lock_battle_rules on public.vip_battles;
create trigger trg_vip_lock_battle_rules
before update on public.vip_battles
for each row execute function public.fn_vip_lock_battle_rules();

create table if not exists public.vip_battle_requests (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  nickname text not null,
  role text not null check (role in ('TRADER','SPECTATOR')),
  pass_version int not null default 1,
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
  failed_attempts int not null default 0,
  locked_until timestamptz,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (battle_id, user_id, role)
);

create table if not exists public.vip_battle_participants (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  nickname text not null,
  role text not null check (role in ('TRADER','SPECTATOR')),
  pass_version int not null default 1,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','BREACHED','ELIMINATED')),
  trading_enabled boolean not null default true,
  balance_inr numeric(14,2) not null default 100000,
  realized_pnl_inr numeric(14,2) not null default 0,
  floating_pnl_inr numeric(14,2) not null default 0,
  equity_inr numeric(14,2) not null default 100000,
  used_margin_inr numeric(14,2) not null default 0,
  sl_strikes int not null default 0,
  breach_reason text,
  revoked_at timestamptz,
  final_rank int,
  joined_at timestamptz not null default now(),
  unique (battle_id, user_id, role)
);

create table if not exists public.vip_battle_trades (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  symbol text not null,
  side text not null check (side in ('BUY','SELL')),
  order_type text not null default 'MARKET' check (order_type in ('MARKET','LIMIT','STOP')),
  status text not null default 'OPEN' check (status in ('PENDING','OPEN','CLOSED','CANCELLED')),
  quantity numeric(14,4) not null check (quantity > 0),
  leverage int not null check (leverage between 1 and 2000),
  entry_price numeric(18,6) not null,
  exit_price numeric(18,6),
  stop_loss numeric(18,6),
  take_profit numeric(18,6),
  sl_grace_deadline timestamptz,
  sl_strikes int not null default 0,
  realized_pnl_inr numeric(14,2) not null default 0,
  close_reason text,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create table if not exists public.vip_battle_messages (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  sender_user_id text not null,
  sender_nickname text not null,
  sender_role text not null check (sender_role in ('ADMIN','TRADER','SPECTATOR')),
  body text not null check (char_length(trim(body)) between 1 and 400),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.vip_battle_history (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null,
  title text not null,
  rules_snapshot jsonb not null default '{}'::jsonb,
  user_id text not null,
  nickname text not null,
  role text not null,
  final_rank int,
  final_equity_inr numeric(14,2) not null,
  final_pnl_inr numeric(14,2) not null,
  sl_strikes int not null default 0,
  breached boolean not null default false,
  breach_reason text,
  settled_at timestamptz not null default now()
);

create table if not exists public.vip_battle_ledger (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.vip_battles(id) on delete cascade,
  user_id text not null,
  entry_type text not null check (entry_type in ('ESCROW_LOCK','PAYOUT','REFUND','FORFEIT','ADJUSTMENT')),
  amount_inr numeric(14,2) not null,
  idempotency_key text not null unique,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.vip_battle_audit_logs (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid references public.vip_battles(id) on delete set null,
  actor_user_id text not null,
  action text not null,
  reason text not null default '',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.vip_battles enable row level security;
alter table public.vip_battle_requests enable row level security;
alter table public.vip_battle_participants enable row level security;
alter table public.vip_battle_trades enable row level security;
alter table public.vip_battle_messages enable row level security;
alter table public.vip_battle_history enable row level security;
alter table public.vip_battle_ledger enable row level security;
alter table public.vip_battle_audit_logs enable row level security;

create or replace function public.settle_vip_battle(p_battle_id uuid)
returns void language plpgsql security definer set search_path = public as Out-Null
declare
  v_battle record;
begin
  perform pg_advisory_xact_lock(hashtext(p_battle_id::text));

  select * into v_battle from public.vip_battles where id = p_battle_id;
  if not found or v_battle.settled_at is not null then
    return;
  end if;

  update public.vip_battle_trades
     set status = 'CLOSED',
         closed_at = coalesce(closed_at, now()),
         close_reason = coalesce(close_reason, 'AUTO_CLOSE_SETTLEMENT')
   where battle_id = p_battle_id and status in ('OPEN','PENDING');

  with ranked as (
    select
      id,
      row_number() over (
        order by
          case when status = 'ACTIVE' then 0 else 1 end,
          equity_inr desc,
          realized_pnl_inr desc,
          sl_strikes asc,
          user_id asc
      ) as rn
    from public.vip_battle_participants
    where battle_id = p_battle_id and role = 'TRADER'
  )
  update public.vip_battle_participants p
     set final_rank = r.rn,
         trading_enabled = false
    from ranked r
   where p.id = r.id;

  insert into public.vip_battle_history (
    battle_id, title, rules_snapshot, user_id, nickname, role,
    final_rank, final_equity_inr, final_pnl_inr, sl_strikes, breached, breach_reason, settled_at
  )
  select
    p.battle_id, v_battle.title, v_battle.rules_json, p.user_id, p.nickname, p.role,
    p.final_rank, p.equity_inr, p.realized_pnl_inr, p.sl_strikes,
    (p.status = 'BREACHED'), p.breach_reason, now()
  from public.vip_battle_participants p
  where p.battle_id = p_battle_id;

  update public.vip_battles
     set status = 'ENDED',
         ended_at = coalesce(ended_at, now()),
         settled_at = now()
   where id = p_battle_id;
end;
Out-Null;