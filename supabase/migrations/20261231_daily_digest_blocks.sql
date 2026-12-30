-- Per-block choices for the unified daily digest.
-- Apply after 20261230_daily_digest.sql. A site deploy does not apply this.
-- Additive: four new columns, default ON. No existing row is rewritten.
-- Turning a block off only hides it in the daily email. Task packs still generate.
-- Signed-in users may update only their own digest flags. Plan and lesson counts stay server-only.

alter table public.profiles
  add column if not exists daily_digest_tasks boolean not null default true;

alter table public.profiles
  add column if not exists daily_digest_vhs boolean not null default true;

alter table public.profiles
  add column if not exists daily_digest_situations boolean not null default true;

alter table public.profiles
  add column if not exists daily_digest_scoreboard boolean not null default true;

grant select (
  daily_digest_tasks,
  daily_digest_vhs,
  daily_digest_situations,
  daily_digest_scoreboard
) on public.profiles to authenticated;

grant update (
  daily_digest_tasks,
  daily_digest_vhs,
  daily_digest_situations,
  daily_digest_scoreboard
) on public.profiles to authenticated;

-- The first digest migration added daily_digest_opt_out for the unsubscribe link.
-- Profile can turn the daily email back on, so the owner of the row may update that flag too.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'daily_digest_opt_out'
  ) then
    grant select (daily_digest_opt_out) on public.profiles to authenticated;
    grant update (daily_digest_opt_out) on public.profiles to authenticated;
  end if;
end $$;
