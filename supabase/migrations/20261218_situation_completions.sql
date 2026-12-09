-- Saves a finished Real Life Situation for the signed-in person.
-- A site deploy does not apply this. Run it in Supabase only after it is approved.
-- Additive: one new table. No existing table, row, or policy is changed.
-- It does not write Retro Legends or any other achievement table.

create table if not exists public.situation_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  scenario_id text not null check (char_length(scenario_id) between 3 and 80),
  ending_id text not null check (char_length(ending_id) between 2 and 40),
  percent integer not null check (percent between 0 and 100),
  mission_achieved boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists situation_completions_user_idx
  on public.situation_completions (user_id, created_at desc);

alter table public.situation_completions enable row level security;

revoke all on public.situation_completions from public, anon, authenticated;
grant select, insert on public.situation_completions to authenticated;

drop policy if exists situation_completions_own on public.situation_completions;
create policy situation_completions_own on public.situation_completions
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists situation_completions_insert on public.situation_completions;
create policy situation_completions_insert on public.situation_completions
  for insert to authenticated
  with check (auth.uid() = user_id);
