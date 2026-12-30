-- Unified daily digest: one send per learner per Madrid day, and a digest-only opt-out.
-- Unsubscribing from the digest does not turn Task packs off.
-- A site deploy does not apply this. Run it in Supabase only after it is approved.
-- Additive: one new column and one new table. No existing table, row, or policy is changed.
-- Clients cannot read the send log. The service role bypasses row security.
-- Nothing is sent until DAILY_DIGEST_ENABLED is the exact word true.

alter table public.profiles
  add column if not exists daily_digest_opt_out boolean not null default false;

create table if not exists public.daily_digest_sends (
  user_id uuid not null references auth.users (id) on delete cascade,
  madrid_day text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, madrid_day),
  constraint daily_digest_sends_day_check check (madrid_day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);

alter table public.daily_digest_sends enable row level security;

revoke all on public.daily_digest_sends from public, anon, authenticated;
