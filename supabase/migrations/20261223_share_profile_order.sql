-- Profile shared links: oldest first, and a Daily challenge title includes its day.
-- Do not apply this until José María confirms. Previews share the production database.
-- Replaces two read functions only. No table, row, or policy is changed.

create or replace function public.exercise_share_title(p_ref text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select left(coalesce(
    (
      select case
        when payload->>'mode' = 'challenge'
          and coalesce(payload->'lesson'->>'day', '') ~ '^\d{4}-\d{2}-\d{2}$'
          and position(payload->'lesson'->>'day' in coalesce(payload->>'title', '')) = 0
        then coalesce(nullif(payload->>'title', ''), 'Daily challenge') || ' · ' || (payload->'lesson'->>'day')
        else coalesce(nullif(payload->>'title', ''), nullif(payload->'lesson'->>'title', ''))
      end
      from public.share_codes
      where code = lower(btrim(coalesce(p_ref, '')))
    ),
    (
      select case
        when payload->>'mode' = 'challenge'
          and coalesce(payload->'lesson'->>'day', '') ~ '^\d{4}-\d{2}-\d{2}$'
          and position(payload->'lesson'->>'day' in coalesce(payload->>'title', '')) = 0
        then coalesce(nullif(payload->>'title', ''), 'Daily challenge') || ' · ' || (payload->'lesson'->>'day')
        else coalesce(nullif(payload->>'title', ''), nullif(payload->'lesson'->>'title', ''))
      end
      from public.shared_exercises
      where id::text = lower(btrim(coalesce(p_ref, '')))
    ),
    'Exercise'
  ), 80);
$$;

create or replace function public.share_funnel_json(p_sender uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with sends as (
    select id, share_ref, channel, created_at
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
    select share_ref, min(created_at) as shared_at
    from sends
    group by share_ref
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'shareRef', refs.share_ref,
    'title', public.exercise_share_title(refs.share_ref),
    'createdAt', refs.shared_at,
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
  ) order by refs.shared_at asc, refs.share_ref), '[]'::jsonb)
  from refs
  left join per_share on per_share.share_ref = refs.share_ref;
$$;

revoke all on function public.exercise_share_title(text) from public, anon, authenticated;
revoke all on function public.share_funnel_json(uuid) from public, anon, authenticated;
