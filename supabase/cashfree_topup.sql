create table if not exists public.topup_orders (
  order_id text primary key,
  user_id text not null,
  pack_id text not null,
  amount_inr integer not null,
  bp_amount integer not null,
  status text not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table if not exists public.wallet_ledger (
  id bigserial primary key,
  order_id text unique not null,
  user_id text not null,
  bp_delta integer not null,
  created_at timestamptz not null default now()
);
