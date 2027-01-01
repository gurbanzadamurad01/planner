-- LTP Planner schema for Supabase / Lovable Cloud
-- Run in the Supabase SQL editor. Creates all tables with user_id + owner-scoped RLS.

create extension if not exists pgcrypto;

-- 1. user_preferences -------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled_tabs text[] not null default '{}',
  unique_id text unique,
  unique_id_hash text,
  last_active_at timestamptz,
  created_at timestamptz not null default now()
);

-- 2. reminders ---------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  description text,
  target_at bigint,
  notified boolean not null default false,
  recurrence text not null default 'none' check (recurrence in ('none', 'yearly')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  sort_order integer,
  created_at timestamptz not null default now()
);
create index if not exists reminders_user_target on public.reminders (user_id, target_at);

-- 3. tasks -------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label text not null,
  description text,
  section text,
  created_at timestamptz not null default now()
);

-- 4. goals -------------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  header text,
  created_at timestamptz not null default now()
);

-- 5. computer_analyze ---------------------------------------------------------
create table if not exists public.computer_analyze (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  serial_number text not null,
  cpu text,
  battery text,
  ssd text,
  notes text,
  created_at timestamptz not null default now()
);

-- 6. posts -------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  platform text,
  section text,
  post_date date,
  start_date date,
  end_date date,
  notes text,
  created_at timestamptz not null default now()
);

-- 7. debts -------------------------------------------------------------------
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  amount numeric,
  duration_value numeric,
  duration_unit text check (duration_unit in ('months', 'years') or duration_unit is null),
  created_at timestamptz not null default now()
);

-- 9. vocabulary ---------------------------------------------------------------
create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  phrase text not null,
  meaning text not null,
  notes text,
  created_at timestamptz not null default now()
);

-- 10. weekly_reviews -----------------------------------------------------------
create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '',
  description text,
  created_at timestamptz not null default now()
);

-- 11. credentials (passwords encrypted client-side before storage) ---------------
create table if not exists public.credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  service_name text not null,
  username text,
  encrypted_password text not null,
  iv text not null,
  salt text not null,
  notes text,
  created_at timestamptz not null default now()
);

-- 8. backups -----------------------------------------------------------------
create table if not exists public.backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  computer_name text not null,
  os text,
  drivers text,
  programs text,
  ipv4 text,
  created_at timestamptz not null default now()
);

-- Row Level Security ---------------------------------------------------------
alter table public.user_preferences enable row level security;
alter table public.reminders enable row level security;
alter table public.tasks enable row level security;
alter table public.goals enable row level security;
alter table public.computer_analyze enable row level security;
alter table public.posts enable row level security;
alter table public.debts enable row level security;
alter table public.backups enable row level security;
alter table public.vocabulary enable row level security;
alter table public.weekly_reviews enable row level security;
alter table public.credentials enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'user_preferences','reminders','tasks','goals',
    'computer_analyze','posts','debts','backups','vocabulary','weekly_reviews','credentials'
  ] loop
    execute format(
      'create policy "owner_select" on public.%I for select to authenticated using (auth.uid() = user_id)', t);
    execute format(
      'create policy "owner_insert" on public.%I for insert to authenticated with check (auth.uid() = user_id)', t);
    execute format(
      'create policy "owner_update" on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format(
      'create policy "owner_delete" on public.%I for delete to authenticated using (auth.uid() = user_id)', t);
  end loop;
end $$;
