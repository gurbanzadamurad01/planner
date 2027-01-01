-- Migration 005: notes field for computer_analyze.
-- Run once in the Supabase SQL editor (safe to re-run).

alter table public.computer_analyze
  add column if not exists notes text;
