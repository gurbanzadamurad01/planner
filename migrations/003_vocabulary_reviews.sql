-- Migration 003: Vocabulary, Weekly Review, reminder ordering/optional dates, debt amounts.
-- Run once in the Supabase SQL editor (safe to re-run).

-- Vocabulary & phrases -------------------------------------------------------
create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  phrase text not null,
  meaning text not null,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.vocabulary enable row level security;

-- Weekly reviews --------------------------------------------------------------
create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null,
  moments text,
  wins text,
  setbacks text,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.weekly_reviews enable row level security;

-- Reminders: optional target date + manual ordering ----------------------------
alter table public.reminders alter column target_at drop not null;
alter table public.reminders add column if not exists sort_order integer;

-- Debts: optional numeric balance + duration (months/years installments) --------
alter table public.debts add column if not exists amount numeric;
alter table public.debts add column if not exists duration_value numeric;
alter table public.debts add column if not exists duration_unit text
  check (duration_unit in ('months', 'years') or duration_unit is null);

-- Owner-scoped RLS for the new tables ------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['vocabulary', 'weekly_reviews'] loop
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
