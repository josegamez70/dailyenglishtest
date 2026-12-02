-- Self-serve academy registration. Not applied by this pull request.
-- Additive: one function. It does not update, delete, or insert any existing row by itself.
-- Existing academy owners, student memberships, and pilot invitations are not rewritten.
-- Signed-in users still cannot set plan from the client. This function is the only new writer.

create or replace function public.register_academy_account()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  actor public.profiles%rowtype;
begin
  if uid is null then
    return 'auth_required';
  end if;
  select * into actor from public.profiles where id = uid;
  if not found then
    return 'not_allowed';
  end if;
  if actor.plan = 'academy' or exists (select 1 from public.academies where owner_id = uid) then
    return 'already_academy';
  end if;
  if exists (select 1 from public.academy_members where user_id = uid) then
    return 'student_linked';
  end if;
  if actor.plan in ('tester', 'pro')
    or actor.billing_provider in ('stripe', 'manual', 'pilot')
    or (actor.plan is not null and actor.plan is distinct from 'free') then
    return 'not_allowed';
  end if;
  update public.profiles
  set plan = 'academy',
      academy_seat_limit = coalesce(academy_seat_limit, 20)
  where id = uid
    and plan is distinct from 'academy';
  return 'ok';
end;
$$;

revoke all on function public.register_academy_account() from public, anon;
grant execute on function public.register_academy_account() to authenticated;
