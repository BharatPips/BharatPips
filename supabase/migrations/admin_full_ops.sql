alter table public.coupons
  add column if not exists discount_type text not null default 'BP',
  add column if not exists discount_value numeric not null default 0,
  add column if not exists min_topup_bp bigint not null default 0,
  add column if not exists max_uses integer not null default 100,
  add column if not exists starts_at timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists is_active boolean not null default true;

create table if not exists public.competitions (
  id text primary key,
  title text not null,
  entry_bp bigint not null default 0,
  capital_usd numeric not null default 5000,
  status text not null default 'Live',
  visibility text not null default 'LIVE',
  rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.app_config (
  id text primary key default 'global',
  maint_enabled boolean not null default false,
  maint_title text not null default 'System Upgrade in Progress',
  maint_eta text not null default 'Jald hi live',
  maint_msg text not null default 'Aapka account aur BP 100% safe hai.',
  pause_signups boolean not null default false,
  pause_topups boolean not null default false,
  pause_trades boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.app_config (id) values ('global') on conflict (id) do nothing;

alter table public.competitions enable row level security;
alter table public.app_config enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'competitions' and policyname = 'competitions_read_all') then
    create policy competitions_read_all on public.competitions for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'app_config' and policyname = 'app_config_read_all') then
    create policy app_config_read_all on public.app_config for select using (true);
  end if;
end $$;
