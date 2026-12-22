-- Profile shared links: newest first.
-- Do not apply this until José María confirms. Previews share the production database.
-- Replaces share_funnel_json only. Daily challenge titles stay as they are.
-- Apply 20261223_share_profile_order.sql first if that file is not yet on production.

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
  ) order by refs.shared_at desc, refs.share_ref), '[]'::jsonb)
  from refs
  left join per_share on per_share.share_ref = refs.share_ref;
$$;

revoke all on function public.share_funnel_json(uuid) from public, anon, authenticated;
