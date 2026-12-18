create table if not exists public.admin_users (
  user_id text primary key,
  email text unique not null,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

create table if not exists public.bp_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  actor_user_id text,
  delta_bp bigint not null,
  balance_before bigint not null,
  balance_after bigint not null,
  entry_type text not null,
  reason text not null,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  action text not null,
  target text not null,
  reason text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.bp_ledger enable row level security;
alter table public.admin_audit_logs enable row level security;

create or replace function public.admin_adjust_bp(
  p_target_user_id text,
  p_delta_bp bigint,
  p_reason text,
  p_idempotency_key text default null
)
returns table(user_id text, balance_before bigint, balance_after bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_email text := coalesce(auth.jwt() ->> 'email', '');
  v_is_admin boolean;
  v_before bigint;
  v_after bigint;
begin
  select exists(
    select 1 from public.admin_users where lower(email) = lower(v_caller_email)
  ) into v_is_admin;

  if not v_is_admin then
    raise exception 'FORBIDDEN: Admin access required';
  end if;

  if p_delta_bp = 0 then
    raise exception 'INVALID_DELTA: BP delta cannot be zero';
  end if;

  if p_idempotency_key is not null and exists(
    select 1 from public.bp_ledger where idempotency_key = p_idempotency_key
  ) then
    return query
    select l.user_id, l.balance_before, l.balance_after
    from public.bp_ledger l
    where l.idempotency_key = p_idempotency_key;
    return;
  end if;

  select bp_balance into v_before
  from public.profiles
  where user_id = p_target_user_id
  for update;

  if not found then
    raise exception 'NOT_FOUND: Target user not found';
  end if;

  v_after := v_before + p_delta_bp;
  if v_after < 0 then
    raise exception 'INSUFFICIENT_BALANCE: Resulting balance cannot be negative';
  end if;

  update public.profiles
  set bp_balance = v_after
  where user_id = p_target_user_id;

  insert into public.bp_ledger(
    user_id, actor_user_id, delta_bp, balance_before, balance_after, entry_type, reason, idempotency_key
  ) values (
    p_target_user_id, auth.uid()::text, p_delta_bp, v_before, v_after,
    case when p_delta_bp >= 0 then 'ADMIN_CASH_IN' else 'ADMIN_CASH_OUT' end,
    p_reason, p_idempotency_key
  );

  insert into public.admin_audit_logs(actor_email, action, target, reason, meta)
  values (
    v_caller_email,
    case when p_delta_bp >= 0 then 'CASH_IN' else 'CASH_OUT' end,
    p_target_user_id,
    p_reason,
    jsonb_build_object('delta_bp', p_delta_bp, 'before', v_before, 'after', v_after)
  );

  return query select p_target_user_id, v_before, v_after;
end;
$$;
