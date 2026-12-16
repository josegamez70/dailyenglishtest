-- Drop the unused WhatsApp Status channel.
-- The funnel stays. No rows are updated. No other table is changed.

alter table public.exercise_share_sends drop constraint if exists exercise_share_sends_channel_check;
alter table public.exercise_share_sends add constraint exercise_share_sends_channel_check
  check (channel in ('wa', 'email', 'link', 'other'));

alter table public.exercise_share_opens drop constraint if exists exercise_share_opens_channel_check;
alter table public.exercise_share_opens add constraint exercise_share_opens_channel_check
  check (channel in ('wa', 'email', 'link', 'other'));

alter table public.exercise_share_events drop constraint if exists exercise_share_events_channel_check;
alter table public.exercise_share_events add constraint exercise_share_events_channel_check
  check (channel in ('wa', 'email', 'link', 'other'));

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
  if clean_channel not in ('wa', 'email', 'link', 'other') then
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

