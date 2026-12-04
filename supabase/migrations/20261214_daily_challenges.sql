-- One stored daily-challenge reading per Madrid day and level.
-- Does not change existing rows or tables. Server writes only. Not applied by this pull request.

create table if not exists public.daily_challenges (
  madrid_day date not null,
  level text not null,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  source text not null default 'pending',
  created_at timestamptz not null default now(),
  primary key (madrid_day, level, kind),
  constraint daily_challenges_level_check check (level in ('B1', 'B2', 'C1')),
  constraint daily_challenges_kind_check check (kind in ('reading', 'listening', 'grammar')),
  constraint daily_challenges_source_check check (source in ('pending', 'generated', 'bank')),
  constraint daily_challenges_payload_check check (jsonb_typeof(payload) = 'object')
);

alter table public.daily_challenges enable row level security;

revoke all on public.daily_challenges from public, anon, authenticated;
