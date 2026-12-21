create table if not exists public.floor_battles (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'VIP Floor Battle',
  status text not null default 'LIVE' check (status in ('DRAFT', 'LOBBY', 'LIVE', 'ENDED', 'CLOSED')),
  visibility text not null default 'BOTH' check (visibility in ('APP', 'ADMIN', 'BOTH')),
  leverage integer not null default 10 check (leverage >= 1),
  lock_leverage boolean not null default true,
  starting_capital_inr numeric(14,2) not null default 100000,
  max_daily_loss_pct numeric(6,2) not null default 5,
  max_drawdown_pct numeric(6,2) not null default 10,
  auto_disqualify boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.floor_battle_participants (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.floor_battles(id) on delete cascade,
  user_id text not null,
  code text not null,
  name text not null,
  role text not null default 'TRADER' check (role in ('TRADER', 'SPECTATOR')),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'BREACHED', 'DISQUALIFIED')),
  breach_reason text check (breach_reason in ('DAILY_DD', 'MAX_DD')),
  breached_at timestamptz,
  starting_capital_inr numeric(14,2) not null default 100000,
  day_start_equity_inr numeric(14,2) not null default 100000,
  balance_inr numeric(14,2) not null default 100000,
  equity_inr numeric(14,2) not null default 100000,
  used_margin_inr numeric(14,2) not null default 0,
  floating_pnl_inr numeric(14,2) not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  open_count integer not null default 0,
  closed_count integer not null default 0,
  avg_close_sec integer not null default 0,
  best_trade_inr numeric(14,2) not null default 0,
  worst_trade_inr numeric(14,2) not null default 0,
  updated_at timestamptz not null default now(),
  unique (battle_id, user_id)
);

create table if not exists public.floor_battle_trades (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.floor_battles(id) on delete cascade,
  participant_id uuid not null references public.floor_battle_participants(id) on delete cascade,
  user_id text not null,
  symbol text not null,
  side text not null check (side in ('BUY', 'SELL')),
  lots numeric(12,4) not null check (lots > 0),
  entry_price numeric(14,6) not null,
  mark_price numeric(14,6) not null,
  sl_price numeric(14,6),
  tp_price numeric(14,6),
  status text not null default 'OPEN' check (status in ('OPEN', 'CLOSED')),
  close_reason text check (close_reason in ('MANUAL', 'SL_HIT', 'TP_HIT', 'BREACH', 'SETTLED')),
  realized_pnl_inr numeric(14,2) not null default 0,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create index if not exists idx_floor_battle_participants_rank
  on public.floor_battle_participants (battle_id, status, equity_inr desc, breached_at asc);

create index if not exists idx_floor_battle_trades_open
  on public.floor_battle_trades (battle_id, user_id, status);