-- Live username check for the registration step.
-- Additive only. Does not update existing profiles and does not drop display_name.
-- claim_username already saves the handle. The app also copies that handle into display_name on save.

create or replace function public.username_available(candidate text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  clean text;
begin
  if auth.uid() is null then
    raise exception 'username_signin';
  end if;
  clean := btrim(coalesce(candidate, ''));
  if clean !~ '^[[:alnum:]_]{3,24}$' then
    return false;
  end if;
  return not exists (
    select 1
    from public.profiles
    where handle is not null
      and lower(handle) = lower(clean)
      and id <> auth.uid()
  );
end;
$$;

revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to authenticated;
