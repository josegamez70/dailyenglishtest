-- Where a new account came from. Additive only.
-- Existing profiles stay null. Nothing here updates or deletes a row.
-- Apply after review. Do not run this file from the app.

alter table public.profiles add column if not exists signup_source text;
alter table public.profiles add column if not exists signup_utm jsonb;
alter table public.profiles add column if not exists signup_referrer text;
alter table public.profiles add column if not exists signup_share_code text;
alter table public.profiles add column if not exists signup_landing text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_signup_source_chk') then
    alter table public.profiles
      add constraint profiles_signup_source_chk
      check (
        signup_source is null
        or signup_source in (
          'share',
          'daily_challenge_share',
          'tiktok',
          'instagram',
          'youtube',
          'google',
          'other_referrer',
          'direct'
        )
      );
  end if;
end $$;

-- The first value stays. A later update, from the owner or from the server, cannot replace it.
create or replace function public.keep_signup_source()
returns trigger
language plpgsql
as $$
begin
  if old.signup_source is not null then
    new.signup_source := old.signup_source;
    new.signup_utm := old.signup_utm;
    new.signup_referrer := old.signup_referrer;
    new.signup_share_code := old.signup_share_code;
    new.signup_landing := old.signup_landing;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_keep_signup_source on public.profiles;
create trigger profiles_keep_signup_source
  before update on public.profiles
  for each row
  execute function public.keep_signup_source();

-- Writes only while signup_source is null. Returns saved, kept, or missing.
create or replace function public.set_signup_source(
  source text,
  utm jsonb,
  referrer text,
  share_code text,
  landing text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  clean text;
  written uuid;
begin
  if auth.uid() is null then
    raise exception 'signup_source_signin';
  end if;
  clean := lower(btrim(coalesce(source, '')));
  if clean not in (
    'share',
    'daily_challenge_share',
    'tiktok',
    'instagram',
    'youtube',
    'google',
    'other_referrer',
    'direct'
  ) then
    clean := 'direct';
  end if;
  if utm is null or jsonb_typeof(utm) <> 'object' then
    utm := '{}'::jsonb;
  end if;
  update public.profiles
  set
    signup_source = clean,
    signup_utm = utm,
    signup_referrer = nullif(left(btrim(coalesce(referrer, '')), 200), ''),
    signup_share_code = nullif(left(btrim(coalesce(share_code, '')), 80), ''),
    signup_landing = nullif(left(btrim(coalesce(landing, '')), 200), '')
  where id = auth.uid()
    and signup_source is null
  returning id into written;
  if written is not null then
    return 'saved';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    return 'kept';
  end if;
  return 'missing';
end;
$$;

revoke all on function public.set_signup_source(text, jsonb, text, text, text) from public;
grant execute on function public.set_signup_source(text, jsonb, text, text, text) to authenticated;
