-- Viply database schema for Supabase. Run once in Supabase → SQL Editor → New query → Run.
-- Accounts live in Supabase Auth (auth.users). Everything else the server keeps is stored here
-- as named JSON documents: usage counters, each client's Brand DNA, plans and calendar,
-- feedback, and the Market Intel briefs, reports and run log.

create table if not exists public.documents (
  name text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Only the Viply server (service role key) may read or write. With row level security on and
-- no policies, the public anon key used for sign-in can't reach this table at all.
alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
