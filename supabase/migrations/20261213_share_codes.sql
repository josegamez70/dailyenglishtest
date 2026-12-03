-- Short public codes for a shared exercise. Does not change existing rows or tables.
-- A 7-character code is /s/<code>. Older /s/<uuid> rows stay on shared_exercises.

create table if not exists public.share_codes (
  code text primary key,
  payload_hash text not null,
  sender_id uuid not null references auth.users (id) on delete cascade,
  handle text not null default '',
  score integer,
  payload jsonb not null,
  sender_correct integer,
  sender_total integer,
  sender_seconds integer,
  created_at timestamptz not null default now(),
  constraint share_codes_code_check check (code ~ '^[abcdefghjkmnpqrstuvwxyz23456789]{7}$'),
  constraint share_codes_payload_hash_key unique (payload_hash),
  constraint share_codes_score_check check (score is null or (score >= 0 and score <= 100)),
  constraint share_codes_payload_check check (jsonb_typeof(payload) = 'object'),
  constraint share_codes_sender_result_check check (
    (sender_correct is null and sender_total is null)
    or (
      sender_correct is not null
      and sender_total is not null
      and sender_total > 0
      and sender_correct >= 0
      and sender_correct <= sender_total
      and (sender_seconds is null or sender_seconds >= 0)
    )
  )
);

create index if not exists share_codes_sender_recent
  on public.share_codes (sender_id, created_at desc);

alter table public.share_codes enable row level security;

revoke all on public.share_codes from public, anon, authenticated;

-- No direct table read. Anyone can read one code through read_share_code.
-- Inserts go through create_share_code, which requires a signed-in user.

create or replace function public.create_share_code(
  p_handle text,
  p_score integer,
  p_payload jsonb,
  p_sender_correct integer default null,
  p_sender_total integer default null,
  p_sender_seconds integer default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  new_code text;
  clean text;
  hash text;
  existing text;
  attempt int;
  spot int;
begin
  if auth.uid() is null then
    raise exception 'share_signin';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'share_payload';
  end if;
  if octet_length(p_payload::text) > 200000 then
    raise exception 'share_too_big';
  end if;
  if p_score is not null and (p_score < 0 or p_score > 100) then
    raise exception 'share_score';
  end if;
  if p_sender_total is not null and (
    p_sender_correct is null
    or p_sender_total <= 0
    or p_sender_correct < 0
    or p_sender_correct > p_sender_total
    or (p_sender_seconds is not null and p_sender_seconds < 0)
  ) then
    raise exception 'share_sender';
  end if;
  clean := left(btrim(coalesce(p_handle, '')), 24);
  hash := md5(p_payload::text);
  select code into existing from public.share_codes where payload_hash = hash;
  if existing is not null then
    return existing;
  end if;
  if (
    select count(*) from public.share_codes
    where sender_id = auth.uid() and created_at > now() - interval '1 hour'
  ) >= 60 then
    raise exception 'share_rate';
  end if;
  for attempt in 1..8 loop
    new_code := '';
    for spot in 1..7 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    begin
      insert into public.share_codes (
        code, payload_hash, sender_id, handle, score, payload, sender_correct, sender_total, sender_seconds
      )
      values (
        new_code, hash, auth.uid(), clean, p_score, p_payload, p_sender_correct, p_sender_total, p_sender_seconds
      )
      on conflict (payload_hash) do nothing;
      select code into existing from public.share_codes where payload_hash = hash;
      if existing is not null then
        return existing;
      end if;
    exception
      when unique_violation then
        null;
    end;
  end loop;
  raise exception 'share_code';
end;
$$;

create or replace function public.read_share_code(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'handle', handle,
    'score', score,
    'sender_correct', sender_correct,
    'sender_total', sender_total,
    'sender_seconds', sender_seconds,
    'payload', payload
  )
  from public.share_codes
  where code = lower(btrim(coalesce(p_code, '')))
    and code ~ '^[abcdefghjkmnpqrstuvwxyz23456789]{7}$';
$$;

revoke all on function public.create_share_code(text, integer, jsonb, integer, integer, integer) from public;
grant execute on function public.create_share_code(text, integer, jsonb, integer, integer, integer) to authenticated;

revoke all on function public.read_share_code(text) from public;
grant execute on function public.read_share_code(text) to anon, authenticated, service_role;
