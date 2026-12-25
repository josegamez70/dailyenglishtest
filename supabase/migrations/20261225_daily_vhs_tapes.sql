-- Today's VHS Video Club tape, one shared tape per Madrid day.
-- A site deploy does not apply this. Run it in Supabase only after it is approved.
-- Additive: one new table. No existing table, row, policy, or bucket is changed.
-- The server writes the tapes with the service role. Learners cannot write them.

create table if not exists public.daily_vhs_tapes (
  madrid_day date not null,
  source text not null default 'pending',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (madrid_day),
  constraint daily_vhs_tapes_source_check check (source in ('pending', 'generated', 'skipped')),
  constraint daily_vhs_tapes_payload_check check (jsonb_typeof(payload) = 'object')
);

create index if not exists daily_vhs_tapes_archive_idx
  on public.daily_vhs_tapes (source, madrid_day desc);

alter table public.daily_vhs_tapes enable row level security;

revoke all on public.daily_vhs_tapes from public, anon, authenticated;
