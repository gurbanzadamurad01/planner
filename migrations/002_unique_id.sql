-- Migration: Unique ID + last activity tracking for LTP Planner
-- Run once in the Supabase SQL editor (safe to re-run).

alter table public.user_preferences
  add column if not exists unique_id text unique,
  add column if not exists unique_id_hash text,
  add column if not exists last_active_at timestamptz;
