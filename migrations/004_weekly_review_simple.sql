-- Migration 004: Simplify weekly_reviews to title + description.
-- Run once in the Supabase SQL editor (safe to re-run).
-- NOTE: legacy columns (week_start, moments, wins, setbacks, notes) are left in
-- place unused so no existing data is lost. Fresh installs use schema.sql which
-- only creates title + description.

alter table public.weekly_reviews
  add column if not exists title text,
  add column if not exists description text;

-- Legacy columns are unused by the simplified UI; week_start was NOT NULL and
-- must be relaxed or inserts fail.
alter table public.weekly_reviews alter column week_start drop not null;
