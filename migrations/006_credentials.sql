-- Migration 006: credentials vault (client-side encrypted passwords).
-- Run once in the Supabase SQL editor (safe to re-run).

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

alter table public.credentials enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'credentials' and policyname = 'owner_select') then
    create policy "owner_select" on public.credentials for select to authenticated using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'credentials' and policyname = 'owner_insert') then
    create policy "owner_insert" on public.credentials for insert to authenticated with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'credentials' and policyname = 'owner_update') then
    create policy "owner_update" on public.credentials for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'credentials' and policyname = 'owner_delete') then
    create policy "owner_delete" on public.credentials for delete to authenticated using (auth.uid() = user_id);
  end if;
end $$;
