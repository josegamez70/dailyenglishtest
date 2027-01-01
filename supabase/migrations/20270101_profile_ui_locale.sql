-- First-contact UI locale for a signed-in account.
-- Apply after 20261231_daily_digest_blocks.sql. A site deploy does not apply this.
-- Additive and nullable. Existing rows stay null, which keeps today's email behaviour.
-- New accounts may store 'es' or 'it' during onboarding. No existing row is rewritten.

alter table public.profiles
  add column if not exists ui_locale text;

alter table public.profiles
  drop constraint if exists profiles_ui_locale_check;

alter table public.profiles
  add constraint profiles_ui_locale_check
  check (ui_locale is null or ui_locale in ('es', 'it'));

grant select (ui_locale) on public.profiles to authenticated;
grant update (ui_locale) on public.profiles to authenticated;
