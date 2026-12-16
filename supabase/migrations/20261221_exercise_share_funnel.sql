-- Funnel for a shared exercise, plus a WhatsApp Status channel.
-- Additive: a new events table, and wa_status added to the channel check on the
-- empty share tables. No other table is changed and no existing row is updated.

alter table public.exercise_share_sends drop constraint if exists exercise_share_sends_channel_check;
alter table public.exercise_share_sends add constraint exercise_share_sends_channel_check
  check (channel in ('wa', 'email', 'link', 'other', 'wa_status'));

alter table public.exercise_share_opens drop constraint if exists exercise_share_opens_channel_check;
alter table public.exercise_share_opens add constraint exercise_share_opens_channel_check
  check (channel in ('wa', 'email', 'link', 'other', 'wa_status'));

create table if not exists public.exercise_share_events (
  id bigint generated always as identity primary key,
  share_id text not null references public.exercise_share_sends (id) on delete cascade,
  channel text not null,
  kind text not null,
  dedupe_key text not null,
  visitor_signed_in boolean not null default false,
  score integer,
  created_at timestamptz not null default now(),
  constraint exercise_share_events_channel_check check (channel in ('wa', 'email', 'link', 'other', 'wa_status')),
  constraint exercise_share_events_kind_check check (kind in ('open', 'start', 'complete', 'signup')),
  constraint exercise_share_events_dedupe_check check (dedupe_key ~ '^[0-9a-f]{32}$'),
  constraint exercise_share_events_score_check check (score is null or (score >= 0 and score <= 100)),
  constraint exercise_share_events_visitor_key unique (share_id, kind, dedupe_key)
);

create index if not exists exercise_share_events_share
  on public.exercise_share_events (share_id, kind);

alter table public.exercise_share_events enable row level security;

revoke all on public.exercise_share_events from public, anon, authenticated;
grant select on public.exercise_share_events to authenticated;

create policy exercise_share_events_owner
  on public.exercise_share_events
  for select
  to authenticated
  using (
    exists (
      select 1 from public.exercise_share_sends as send
      where send.id = exercise_share_events.share_id
        and send.sender_id = auth.uid()
    )
  );

create or replace function public.record_exercise_share(p_share_ref text, p_channel text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  clean_ref text := lower(btrim(coalesce(p_share_ref, '')));
  clean_channel text := lower(btrim(coalesce(p_channel, '')));
  owner uuid;
  existing text;
  new_id text;
  attempt int;
  spot int;
begin
  if auth.uid() is null then
    return null;
  end if;
  if clean_channel not in ('wa', 'email', 'link', 'other', 'wa_status') then
    return null;
  end if;
  if clean_ref !~ '^[abcdefghjkmnpqrstuvwxyz23456789]{7}$'
    and clean_ref !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  owner := public.exercise_share_owner(clean_ref);
  if owner is null or owner <> auth.uid() then
    return null;
  end if;
  select id into existing
  from public.exercise_share_sends
  where share_ref = clean_ref and channel = clean_channel and sender_id = auth.uid();
  if existing is not null then
    return existing;
  end if;
  if (
    select count(*) from public.exercise_share_sends
    where sender_id = auth.uid() and created_at > now() - interval '1 hour'
  ) >= 60 then
    return null;
  end if;
  for attempt in 1..8 loop
    new_id := '';
    for spot in 1..7 loop
      new_id := new_id || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    begin
      insert into public.exercise_share_sends (id, share_ref, sender_id, channel)
      values (new_id, clean_ref, auth.uid(), clean_channel);
      return new_id;
    exception
      when unique_violation then
        select id into existing
        from public.exercise_share_sends
        where share_ref = clean_ref and channel = clean_channel and sender_id = auth.uid();
        if existing is not null then
          return existing;
        end if;
    end;
  end loop;
  return null;
end;
$$;

create or replace function public.log_exercise_share_open(
  p_share_id text,
  p_channel text,
  p_dedupe_key text,
  p_signed_in boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_id text := lower(btrim(coalesce(p_share_id, '')));
  clean_channel text := lower(btrim(coalesce(p_channel, '')));
  clean_key text := lower(btrim(coalesce(p_dedupe_key, '')));
  stored_channel text;
begin
  if clean_id !~ '^[abcdefghjkmnpqrstuvwxyz23456789]{7}$' then
    return false;
  end if;
  if clean_channel not in ('wa', 'email', 'link', 'other', 'wa_status') then
    return false;
  end if;
  if clean_key !~ '^[0-9a-f]{32}$' then
    return false;
  end if;
  select channel into stored_channel from public.exercise_share_sends where id = clean_id;
  if stored_channel is null or stored_channel <> clean_channel then
    return false;
  end if;
  insert into public.exercise_share_events (share_id, channel, kind, dedupe_key, visitor_signed_in)
  values (clean_id, clean_channel, 'open', clean_key, coalesce(p_signed_in, false))
  on conflict (share_id, kind, dedupe_key) do nothing;
  if exists (
    select 1 from public.exercise_share_opens
    where share_id = clean_id
      and channel = clean_channel
      and dedupe_key = clean_key
      and opened_at > now() - interval '24 hours'
  ) then
    return false;
  end if;
  if (
    select count(*) from public.exercise_share_opens
    where share_id = clean_id and opened_at > now() - interval '1 minute'
  ) >= 30 then
    return false;
  end if;
  insert into public.exercise_share_opens (share_id, channel, visitor_signed_in, dedupe_key)
  values (clean_id, clean_channel, coalesce(p_signed_in, false), clean_key);
  return true;
end;
$$;

create or replace function public.log_exercise_share_event(
  p_share_id text,
  p_channel text,
  p_kind text,
  p_dedupe_key text,
  p_signed_in boolean,
  p_score integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_id text := lower(btrim(coalesce(p_share_id, '')));
  clean_channel text := lower(btrim(coalesce(p_channel, '')));
  clean_kind text := lower(btrim(coalesce(p_kind, '')));
  clean_key text := lower(btrim(coalesce(p_dedupe_key, '')));
  stored_channel text;
  clean_score integer;
begin
  if clean_id !~ '^[abcdefghjkmnpqrstuvwxyz23456789]{7}$' then
    return false;
  end if;
  if clean_channel not in ('wa', 'email', 'link', 'other', 'wa_status') then
    return false;
  end if;
  if clean_kind not in ('start', 'complete', 'signup') then
    return false;
  end if;
  if clean_key !~ '^[0-9a-f]{32}$' then
    return false;
  end if;
  if p_score is not null and (p_score < 0 or p_score > 100) then
    return false;
  end if;
  select channel into stored_channel from public.exercise_share_sends where id = clean_id;
  if stored_channel is null or stored_channel <> clean_channel then
    return false;
  end if;
  clean_score := case when clean_kind = 'complete' then p_score else null end;
  insert into public.exercise_share_events (share_id, channel, kind, dedupe_key, visitor_signed_in, score)
  values (clean_id, clean_channel, clean_kind, clean_key, coalesce(p_signed_in, false), clean_score)
  on conflict (share_id, kind, dedupe_key) do nothing;
  return true;
end;
$$;

create or replace function public.share_funnel_json(p_sender uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with sends as (
    select id, share_ref, channel
    from public.exercise_share_sends
    where p_sender is null or sender_id = p_sender
  ),
  activity as (
    select s.share_ref, s.channel, 'open'::text as kind, o.dedupe_key, null::integer as score
    from sends s
    join public.exercise_share_opens o on o.share_id = s.id
    union
    select s.share_ref, s.channel, e.kind, e.dedupe_key, e.score
    from sends s
    join public.exercise_share_events e on e.share_id = s.id
  ),
  per_channel as (
    select
      share_ref,
      channel,
      count(distinct dedupe_key) filter (where kind = 'open')::int as opened,
      count(distinct dedupe_key) filter (where kind = 'start')::int as started,
      count(distinct dedupe_key) filter (where kind = 'complete')::int as completed,
      count(distinct dedupe_key) filter (where kind = 'signup')::int as signups,
      round(avg(score) filter (where kind = 'complete' and score is not null))::int as score_average
    from activity
    group by share_ref, channel
  ),
  per_share as (
    select
      share_ref,
      count(distinct dedupe_key) filter (where kind = 'open')::int as opened,
      count(distinct dedupe_key) filter (where kind = 'start')::int as started,
      count(distinct dedupe_key) filter (where kind = 'complete')::int as completed,
      count(distinct dedupe_key) filter (where kind = 'signup')::int as signups,
      round(avg(score) filter (where kind = 'complete' and score is not null))::int as score_average
    from activity
    group by share_ref
  ),
  refs as (
    select distinct share_ref from sends
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'shareRef', refs.share_ref,
    'title', public.exercise_share_title(refs.share_ref),
    'opened', coalesce(per_share.opened, 0),
    'started', coalesce(per_share.started, 0),
    'completed', coalesce(per_share.completed, 0),
    'signups', coalesce(per_share.signups, 0),
    'scoreAverage', per_share.score_average,
    'channels', coalesce((
      select jsonb_object_agg(
        per_channel.channel,
        jsonb_build_object(
          'opened', per_channel.opened,
          'started', per_channel.started,
          'completed', per_channel.completed,
          'signups', per_channel.signups,
          'scoreAverage', per_channel.score_average
        )
      )
      from per_channel
      where per_channel.share_ref = refs.share_ref
    ), '{}'::jsonb)
  ) order by coalesce(per_share.opened, 0) desc, refs.share_ref), '[]'::jsonb)
  from refs
  left join per_share on per_share.share_ref = refs.share_ref;
$$;

create or replace function public.my_exercise_share_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then '[]'::jsonb
    else public.share_funnel_json(auth.uid())
  end;
$$;

create or replace function public.admin_exercise_share_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with exercises as (
    select value as exercise
    from jsonb_array_elements(public.share_funnel_json(null)) as value
  ),
  channel_rows as (
    select
      ch.key as channel,
      sum((ch.value->>'opened')::int)::int as opened,
      sum((ch.value->>'started')::int)::int as started,
      sum((ch.value->>'completed')::int)::int as completed,
      sum((ch.value->>'signups')::int)::int as signups,
      round(avg((ch.value->>'scoreAverage')::numeric) filter (
        where coalesce((ch.value->>'completed')::int, 0) > 0 and ch.value->>'scoreAverage' is not null
      ))::int as score_average
    from exercises
    cross join lateral jsonb_each(exercises.exercise->'channels') as ch
    group by ch.key
  )
  select jsonb_build_object(
    'opened', coalesce(sum((exercise->>'opened')::int), 0),
    'started', coalesce(sum((exercise->>'started')::int), 0),
    'completed', coalesce(sum((exercise->>'completed')::int), 0),
    'signups', coalesce(sum((exercise->>'signups')::int), 0),
    'scoreAverage', round(avg((exercise->>'scoreAverage')::numeric) filter (
      where coalesce((exercise->>'completed')::int, 0) > 0 and exercise->>'scoreAverage' is not null
    ))::int,
    'channels', coalesce((
      select jsonb_object_agg(
        channel,
        jsonb_build_object(
          'opened', opened,
          'started', started,
          'completed', completed,
          'signups', signups,
          'scoreAverage', score_average
        )
      )
      from channel_rows
    ), '{}'::jsonb),
    'exercises', coalesce((select jsonb_agg(exercise) from exercises), '[]'::jsonb)
  )
  from exercises;
$$;

revoke all on function public.log_exercise_share_event(text, text, text, text, boolean, integer) from public;
revoke all on function public.share_funnel_json(uuid) from public, anon, authenticated;
grant execute on function public.log_exercise_share_event(text, text, text, text, boolean, integer) to anon, authenticated;
