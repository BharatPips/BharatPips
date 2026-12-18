alter table public.admin_audit_logs
  add column if not exists actor_email text not null default '',
  add column if not exists target text not null default '',
  add column if not exists reason text not null default '',
  add column if not exists meta jsonb not null default '{}'::jsonb;

alter table public.competitions
  add column if not exists rules jsonb not null default '{}'::jsonb,
  add column if not exists rules_json jsonb not null default '{}'::jsonb,
  add column if not exists visibility text not null default 'LIVE';

alter table public.app_config
  add column if not exists maintenance_enabled boolean not null default false,
  add column if not exists maintenance_title text not null default 'System Upgrade in Progress',
  add column if not exists maintenance_message text not null default 'Aapka account aur BP 100% safe hai.',
  add column if not exists maintenance_eta text not null default 'Jald hi live',
  add column if not exists updated_by text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'bp_ledger_user_id_fkey'
  ) then
    alter table public.bp_ledger
      add constraint bp_ledger_user_id_fkey
      foreign key (user_id) references public.profiles(user_id) on delete cascade not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'coupon_redemptions_user_id_fkey'
  ) then
    alter table public.coupon_redemptions
      add constraint coupon_redemptions_user_id_fkey
      foreign key (user_id) references public.profiles(user_id) on delete cascade not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'coupon_redemptions_code_fkey'
  ) then
    alter table public.coupon_redemptions
      add constraint coupon_redemptions_code_fkey
      foreign key (code) references public.coupons(code) on delete cascade not valid;
  end if;
end $$;

-- Keep admin_users private from client realtime/anon reads
revoke all on table public.admin_users from anon, authenticated;
