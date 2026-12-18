create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  user_id text not null,
  bp_credited bigint not null,
  redeemed_at timestamptz not null default now(),
  unique (code, user_id)
);

alter table public.coupon_redemptions enable row level security;

create or replace function public.redeem_coupon(
  p_code text,
  p_user_id text
)
returns table(code text, bp_credited bigint, balance_after bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(p_code));
  v_bp bigint;
  v_used int;
  v_max int;
  v_active boolean;
  v_before bigint;
  v_after bigint;
begin
  select reward_bp, used_count, max_uses, is_active
    into v_bp, v_used, v_max, v_active
  from public.coupons
  where upper(code) = v_code
  for update;

  if not found or not coalesce(v_active, false) then
    raise exception 'INVALID_COUPON: Coupon inactive or not found';
  end if;

  if v_max is not null and v_used >= v_max then
    raise exception 'COUPON_EXHAUSTED: Usage limit reached';
  end if;

  if exists (
    select 1 from public.coupon_redemptions
    where upper(coupon_redemptions.code) = v_code and user_id = p_user_id
  ) then
    raise exception 'ALREADY_REDEEMED: Coupon already used by this account';
  end if;

  select bp_balance into v_before
  from public.profiles
  where user_id = p_user_id
  for update;

  v_after := coalesce(v_before, 0) + v_bp;

  update public.profiles set bp_balance = v_after where user_id = p_user_id;
  update public.coupons set used_count = coalesce(used_count, 0) + 1 where upper(code) = v_code;

  insert into public.coupon_redemptions(code, user_id, bp_credited)
  values (v_code, p_user_id, v_bp);

  insert into public.bp_ledger(
    user_id, actor_user_id, delta_bp, balance_before, balance_after, entry_type, reason
  ) values (
    p_user_id, auth.uid()::text, v_bp, coalesce(v_before, 0), v_after, 'COUPON_REDEEM', v_code
  );

  return query select v_code, v_bp, v_after;
end;
$$;
