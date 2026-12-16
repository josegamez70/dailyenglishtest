-- Count opens of a shared exercise.
-- Do not apply this until José María confirms. Previews share the production database.
-- A visitor is not identified: no IP, no email, no account id, no user agent.
-- The same browser key counts once per link per 24 hours.
-- The page calls log_exercise_share_open after it loads. A link preview does not.

create table if not exists public.exercise_share_sends (
  id text primary key,
  share_ref text not null,
  sender_id uuid not null references auth.users (id) on delete cascade,
  channel text not null,
  created_at timestamptz not null default now(),
  constraint exercise_share_sends_id_check check (id ~ '^[abcdefghjkmnpqrstuvwxyz23456789]{7}$'),
  constraint exercise_share_sends_ref_check check (
    share_ref ~ '^[abcdefghjkmnpqrstuvwxyz23456789]{7}$'
    or share_ref ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ),
  constraint exercise_share_sends_channel_check check (channel in ('wa', 'email', 'link', 'other')),
  constraint exercise_share_sends_ref_channel_key unique (share_ref, channel, sender_id)
);

create index if not exists exercise_share_sends_sender
  on public.exercise_share_sends (sender_id, created_at desc);

create table if not exists public.exercise_share_opens (
  id bigint generated always as identity primary key,
  share_id text not null references public.exercise_share_sends (id) on delete cascade,
  channel text not null,
  opened_at timestamptz not null default now(),
  visitor_signed_in boolean not null default false,
  dedupe_key text not null,
  constraint exercise_share_opens_channel_check check (channel in ('wa', 'email', 'link', 'other')),
  constraint exercise_share_opens_dedupe_check check (dedupe_key ~ '^[0-9a-f]{32}$')
);

create index if not exists exercise_share_opens_dedupe
  on public.exercise_share_opens (share_id, channel, dedupe_key, opened_at desc);

alter table public.exercise_share_sends enable row level security;
alter table public.exercise_share_opens enable row level security;

revoke all on public.exercise_share_sends from public, anon, authenticated;
revoke all on public.exercise_share_opens from public, anon, authenticated;

-- Select is limited by the policies below. Insert, update, and delete stay closed.
grant select on public.exercise_share_sends to authenticated;
grant select on public.exercise_share_opens to authenticated;

-- The sharer can read their own rows. Anonymous visitors cannot read either table.
create policy exercise_share_sends_owner
  on public.exercise_share_sends
  for select
  to authenticated
  using (sender_id = auth.uid());

create policy exercise_share_opens_owner
  on public.exercise_share_opens
  for select
  to authenticated
  using (
    exists (
      select 1 from public.exercise_share_sends as send
      where send.id = exercise_share_opens.share_id
        and send.sender_id = auth.uid()
    )
  );

-- No insert or update policy. Writes go through the functions below.

create or replace function public.exercise_share_owner(p_ref text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select sender_id from public.share_codes where code = lower(btrim(coalesce(p_ref, '')))),
    (select sender_id from public.shared_exercises where id::text = lower(btrim(coalesce(p_ref, ''))))
  );
$$;

create or replace function public.exercise_share_title(p_ref text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select left(coalesce(
    (
      select coalesce(nullif(payload->>'title', ''), nullif(payload->'lesson'->>'title', ''))
      from public.share_codes
      where code = lower(btrim(coalesce(p_ref, '')))
    ),
    (
      select coalesce(nullif(payload->>'title', ''), nullif(payload->'lesson'->>'title', ''))
      from public.shared_exercises
      where id::text = lower(btrim(coalesce(p_ref, '')))
    ),
    'Exercise'
  ), 80);
$$;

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
  if clean_channel not in ('wa', 'email', 'link', 'other') then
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
  if clean_channel not in ('wa', 'email', 'link', 'other') then
    return false;
  end if;
  if clean_key !~ '^[0-9a-f]{32}$' then
    return false;
  end if;
  select channel into stored_channel from public.exercise_share_sends where id = clean_id;
  if stored_channel is null or stored_channel <> clean_channel then
    return false;
  end if;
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

create or replace function public.my_exercise_share_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with refs as (
    select distinct share_ref
    from public.exercise_share_sends
    where sender_id = auth.uid()
  )
  select coalesce(jsonb_agg(to_jsonb(stat) order by stat.people desc, stat.title), '[]'::jsonb)
  from (
    select
      refs.share_ref as "shareRef",
      public.exercise_share_title(refs.share_ref) as title,
      count(opens.id)::int as people,
      jsonb_build_object(
        'wa', count(opens.id) filter (where opens.channel = 'wa'),
        'email', count(opens.id) filter (where opens.channel = 'email'),
        'link', count(opens.id) filter (where opens.channel = 'link'),
        'other', count(opens.id) filter (where opens.channel = 'other')
      ) as channels
    from refs
    left join public.exercise_share_sends as sends
      on sends.share_ref = refs.share_ref and sends.sender_id = auth.uid()
    left join public.exercise_share_opens as opens on opens.share_id = sends.id
    group by refs.share_ref
  ) as stat;
$$;

create or replace function public.admin_exercise_share_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with refs as (
    select distinct share_ref from public.exercise_share_sends
  ),
  exercises as (
    select
      refs.share_ref as "shareRef",
      public.exercise_share_title(refs.share_ref) as title,
      count(opens.id)::int as people,
      jsonb_build_object(
        'wa', count(opens.id) filter (where opens.channel = 'wa'),
        'email', count(opens.id) filter (where opens.channel = 'email'),
        'link', count(opens.id) filter (where opens.channel = 'link'),
        'other', count(opens.id) filter (where opens.channel = 'other')
      ) as channels
    from refs
    left join public.exercise_share_sends as sends on sends.share_ref = refs.share_ref
    left join public.exercise_share_opens as opens on opens.share_id = sends.id
    group by refs.share_ref
  )
  select jsonb_build_object(
    'people', coalesce(sum(people), 0),
    'channels', jsonb_build_object(
      'wa', coalesce(sum((channels->>'wa')::int), 0),
      'email', coalesce(sum((channels->>'email')::int), 0),
      'link', coalesce(sum((channels->>'link')::int), 0),
      'other', coalesce(sum((channels->>'other')::int), 0)
    ),
    'exercises', coalesce(jsonb_agg(to_jsonb(exercises) order by people desc, title), '[]'::jsonb)
  )
  from exercises;
$$;

revoke all on function public.exercise_share_owner(text) from public, anon, authenticated;
revoke all on function public.exercise_share_title(text) from public, anon, authenticated;
revoke all on function public.record_exercise_share(text, text) from public;
revoke all on function public.log_exercise_share_open(text, text, text, boolean) from public;
revoke all on function public.my_exercise_share_stats() from public;
revoke all on function public.admin_exercise_share_stats() from public, anon, authenticated;

grant execute on function public.record_exercise_share(text, text) to authenticated;
grant execute on function public.log_exercise_share_open(text, text, text, boolean) to anon, authenticated;
grant execute on function public.my_exercise_share_stats() to authenticated;
grant execute on function public.admin_exercise_share_stats() to service_role;
