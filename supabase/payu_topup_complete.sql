alter table public.profiles
  add column if not exists bp_balance integer not null default 0;

create table if not exists public.topup_orders (
  order_id text primary key,
  user_id text not null,
  bp_amount integer not null,
  rate_inr numeric(10,2) not null default 92.00,
  base_inr numeric(12,2) not null,
  coupon_code text,
  discount_inr numeric(12,2) not null default 0,
  charges_4pct_inr numeric(12,2) not null default 0,
  final_amount_inr numeric(12,2) not null,
  status text not null default 'PENDING',
  payu_txnid text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists idx_topup_orders_user_created
  on public.topup_orders (user_id, created_at desc);

create table if not exists public.wallet_ledger (
  id bigserial primary key,
  order_id text unique not null,
  user_id text not null,
  bp_delta integer not null,
  paid_inr numeric(12,2) not null default 0,
  entry_type text not null default 'PAYU_TOPUP',
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_wallet_ledger_user_created
  on public.wallet_ledger (user_id, created_at desc);

create or replace function public.credit_bp_from_payu(
  p_order_id text,
  p_user_id text,
  p_bp_delta integer,
  p_paid_inr numeric default 0,
  p_note text default 'PayU Topup'
) returns boolean
language plpgsql
security definer
as $$
declare
  inserted_count integer := 0;
begin
  insert into public.wallet_ledger (order_id, user_id, bp_delta, paid_inr, entry_type, note)
  values (p_order_id, p_user_id, p_bp_delta, p_paid_inr, 'PAYU_TOPUP', p_note)
  on conflict (order_id) do nothing;

  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then
    return false;
  end if;

  update public.topup_orders
  set status = 'PAID', paid_at = coalesce(paid_at, now())
  where order_id = p_order_id;

  update public.profiles
  set bp_balance = coalesce(bp_balance, 0) + p_bp_delta
  where upper(user_id) = upper(p_user_id);

  return true;
end;
$$;
