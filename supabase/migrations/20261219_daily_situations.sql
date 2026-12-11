-- Today's Real Life Situation, one shared visit per Madrid day and level,
-- and one finished visit per learner per day.
-- A site deploy does not apply this. Run it in Supabase only after it is approved.
-- Additive: two new tables and one public audio bucket.
-- No existing table, row, policy, or bucket is changed.
-- The server writes the visits with the service role. Learners cannot write them.
-- Audio files are public to read and are not writable by the browser.

insert into storage.buckets (id, name, public)
values ('daily-situations', 'daily-situations', true)
on conflict (id) do update set public = true;

drop policy if exists daily_situations_public_read on storage.objects;
create policy daily_situations_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'daily-situations');

create table if not exists public.daily_situations (
  madrid_day date not null,
  level text not null,
  source text not null default 'pending',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (madrid_day, level),
  constraint daily_situations_level_check check (level in ('B1', 'B2', 'C1')),
  constraint daily_situations_source_check check (source in ('pending', 'generated', 'skipped')),
  constraint daily_situations_payload_check check (jsonb_typeof(payload) = 'object')
);

alter table public.daily_situations enable row level security;

revoke all on public.daily_situations from public, anon, authenticated;

create table if not exists public.daily_situation_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  madrid_day date not null,
  level text not null,
  ending_id text not null,
  percent integer not null check (percent between 0 and 100),
  quiz_score integer not null check (quiz_score >= 0),
  quiz_total integer not null check (quiz_total > 0 and quiz_score <= quiz_total),
  mission_achieved boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, madrid_day),
  constraint daily_situation_attempt_level_check check (level in ('B1', 'B2', 'C1'))
);

create index if not exists daily_situation_attempts_day_idx
  on public.daily_situation_attempts (madrid_day, created_at desc);

alter table public.daily_situation_attempts enable row level security;

revoke all on public.daily_situation_attempts from public, anon, authenticated;
grant select on public.daily_situation_attempts to authenticated;

drop policy if exists daily_situation_attempts_own on public.daily_situation_attempts;
create policy daily_situation_attempts_own on public.daily_situation_attempts
  for select to authenticated
  using (auth.uid() = user_id);
