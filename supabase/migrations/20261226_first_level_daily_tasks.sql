-- First-time level choice, and a daily Task packs email for registered addresses.
-- A site deploy does not apply this. Run it in Supabase only after it is approved.
-- Safe to run more than once.
--
-- Inspect these counts on production before applying. This file does not print them.
--   select count(*) from auth.users where email is not null and btrim(email) <> '';
--   select count(*) from auth.users
--     where email_confirmed_at is not null
--       and email is not null and btrim(email) <> ''
--       and lower(btrim(email)) not like '%@example.com';
--   select count(*) from public.profiles;
--   select count(*) from public.profiles where level_chosen is not true;
--   select default_level, count(*) from public.profiles group by 1 order by 1;
--   select enabled, email_reminders, count(*) from public.task_settings group by 1, 2;
--   select count(*) from auth.users u
--     where u.email is not null and btrim(u.email) <> ''
--       and u.email_confirmed_at is not null
--       and lower(btrim(u.email)) not like '%@example.com'
--       and not exists (select 1 from public.task_settings t where t.user_id = u.id);
--
-- Existing profiles are marked as having chosen a level, so signed-in learners are not asked again.
-- A blank or unknown profile level becomes B2. B1, B2, and C1 stay as they are.
-- A1 and A2 become B1. C2 becomes C1.
--
-- Daily email backfill, for every confirmed auth user whose email is not an @example.com test address:
--   unconfirmed emails and @example.com addresses are skipped
--   no task_settings row: insert the defaults below, enabled, with email reminders on
--   enabled row: leave that custom schedule as it is
--   disabled or unsubscribed row: leave it off
-- Academy owners and academy students are included the same way as individual accounts.
-- Later logins never turn a disabled row back on. complete_first_level inserts a row only when none exists.

alter table public.profiles add column if not exists level_chosen boolean;

update public.profiles
set level_chosen = true
where level_chosen is null;

alter table public.profiles alter column level_chosen set default false;
alter table public.profiles alter column level_chosen set not null;

grant update (level_chosen) on public.profiles to authenticated;

update public.profiles
set default_level = 'B1'
where upper(btrim(coalesce(default_level, ''))) in ('A1', 'A2');

update public.profiles
set default_level = 'C1'
where upper(btrim(coalesce(default_level, ''))) in ('C2');

update public.profiles
set default_level = 'B2'
where default_level is null
   or btrim(default_level) = ''
   or upper(btrim(default_level)) not in ('B1', 'B2', 'C1');

create schema if not exists private;

create or replace function private.task_level_from_profile(raw text)
returns text
language sql
immutable
as $$
  select case
    when upper(btrim(coalesce(raw, ''))) in ('B2', 'INTERMEDIATE') then 'intermediate'
    when upper(btrim(coalesce(raw, ''))) in ('C1', 'C2', 'ADVANCED') then 'advanced'
    when upper(btrim(coalesce(raw, ''))) in ('B1', 'A1', 'A2', 'BEGINNER') then 'beginner'
    else 'intermediate'
  end;
$$;

create or replace function private.grammar_level_from_profile(raw text)
returns text
language sql
immutable
as $$
  select case private.task_level_from_profile(raw)
    when 'advanced' then 'C1'
    when 'beginner' then 'B1'
    else 'B2'
  end;
$$;

create or replace function private.pick_task_topic()
returns text
language sql
volatile
as $$
  select (array[
    'daily life',
    'fantasy',
    'school_college',
    'mystery',
    'adventure',
    'science',
    'economy_finance',
    'travel',
    'hobbies',
    'health_sports',
    'technology',
    'culture_food'
  ])[1 + floor(random() * 12)::int];
$$;

create or replace function private.pick_grammar_exercise()
returns text
language sql
volatile
as $$
  select (array['blanks', 'phrasal', 'order'])[1 + floor(random() * 3)::int];
$$;

revoke all on function private.task_level_from_profile(text) from public, anon, authenticated;
revoke all on function private.grammar_level_from_profile(text) from public, anon, authenticated;
revoke all on function private.pick_task_topic() from public, anon, authenticated;
revoke all on function private.pick_grammar_exercise() from public, anon, authenticated;

-- Insert the default daily schedule only when this person has no task_settings row.
create or replace function private.ensure_default_daily_tasks(target uuid, raw_level text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if target is null then
    return;
  end if;
  insert into public.task_settings (
    user_id,
    enabled,
    email_reminders,
    frequency,
    level,
    topic,
    word_count,
    question_count,
    reading_format,
    listening_format,
    listening_topic,
    grammar_level,
    grammar_exercise,
    grammar_topic,
    packs_per_day,
    vocabulary_mode
  )
  values (
    target,
    true,
    true,
    'daily',
    private.task_level_from_profile(raw_level),
    private.pick_task_topic(),
    100,
    5,
    'text',
    'dialogue',
    private.pick_task_topic(),
    private.grammar_level_from_profile(raw_level),
    private.pick_grammar_exercise(),
    '',
    1,
    ''
  )
  on conflict (user_id) do nothing;
end;
$$;

revoke all on function private.ensure_default_daily_tasks(uuid, text) from public, anon, authenticated;

insert into public.task_settings (
  user_id,
  enabled,
  email_reminders,
  frequency,
  level,
  topic,
  word_count,
  question_count,
  reading_format,
  listening_format,
  listening_topic,
  grammar_level,
  grammar_exercise,
  grammar_topic,
  packs_per_day,
  vocabulary_mode
)
select
  u.id,
  true,
  true,
  'daily',
  private.task_level_from_profile(p.default_level),
  private.pick_task_topic(),
  100,
  5,
  'text',
  'dialogue',
  private.pick_task_topic(),
  private.grammar_level_from_profile(p.default_level),
  private.pick_grammar_exercise(),
  '',
  1,
  ''
from auth.users u
left join public.profiles p on p.id = u.id
where u.email is not null
  and btrim(u.email) <> ''
  and u.email_confirmed_at is not null
  and lower(btrim(u.email)) not like '%@example.com'
  and not exists (
    select 1 from public.task_settings t where t.user_id = u.id
  );

-- First save of B1, B2, or C1. A later call keeps the saved level and does not touch Tasks.
create or replace function public.complete_first_level(p_level text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen text;
  already boolean;
  current_level text;
begin
  if auth.uid() is null then
    raise exception 'level_signin';
  end if;
  chosen := upper(btrim(coalesce(p_level, '')));
  if chosen not in ('B1', 'B2', 'C1') then
    raise exception 'level_format';
  end if;
  select level_chosen, default_level
    into already, current_level
  from public.profiles
  where id = auth.uid();
  if not found then
    raise exception 'level_missing';
  end if;
  if already then
    return coalesce(nullif(btrim(current_level), ''), 'B2');
  end if;
  update public.profiles
  set default_level = chosen,
      level_chosen = true
  where id = auth.uid()
    and level_chosen = false;
  perform private.ensure_default_daily_tasks(auth.uid(), chosen);
  return chosen;
end;
$$;

revoke all on function public.complete_first_level(text) from public, anon;
grant execute on function public.complete_first_level(text) to authenticated;
