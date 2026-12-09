-- DET Coins preview. A site deploy does not apply this. Run it in Supabase only after it is approved.
-- Additive: two new tables and three functions. No existing table, row, policy, or grant is changed.
-- Balances are written only by these SECURITY DEFINER functions. Signed-in users can read their own rows.

create table if not exists public.coin_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null check (amount <> 0),
  reason text not null check (reason in ('exercise', 'daily', 'streak', 'situation', 'shop', 'cafe')),
  source_key text not null check (char_length(source_key) between 3 and 120),
  created_at timestamptz not null default now()
);

create unique index if not exists coin_ledger_user_source_uidx
  on public.coin_ledger (user_id, source_key);

create index if not exists coin_ledger_user_day_idx
  on public.coin_ledger (user_id, created_at desc);

create table if not exists public.coin_purchases (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null check (char_length(item_id) between 3 and 40),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.coin_ledger enable row level security;
alter table public.coin_purchases enable row level security;

revoke all on public.coin_ledger from public, anon, authenticated;
revoke all on public.coin_purchases from public, anon, authenticated;
grant select on public.coin_ledger to authenticated;
grant select on public.coin_purchases to authenticated;

drop policy if exists coin_ledger_read on public.coin_ledger;
create policy coin_ledger_read on public.coin_ledger
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists coin_purchases_read on public.coin_purchases;
create policy coin_purchases_read on public.coin_purchases
  for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.coin_madrid_today()
returns date
language sql
stable
as $$
  select (timezone('Europe/Madrid', now()))::date;
$$;

create or replace function public.coin_balance_of(uid uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(amount), 0)::integer
  from public.coin_ledger
  where user_id = uid;
$$;

create or replace function public.coin_earned_today(uid uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(amount), 0)::integer
  from public.coin_ledger
  where user_id = uid
    and amount > 0
    and (timezone('Europe/Madrid', created_at))::date = public.coin_madrid_today();
$$;

create or replace function public.coin_streak_days()
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := public.coin_madrid_today();
  cursor date;
  counted integer := 0;
begin
  if uid is null then
    return 0;
  end if;
  cursor := today;
  if not exists (
    select 1 from public.test_results
    where user_id = uid and (timezone('Europe/Madrid', created_at))::date = cursor
  ) then
    cursor := today - 1;
  end if;
  while exists (
    select 1 from public.test_results
    where user_id = uid and (timezone('Europe/Madrid', created_at))::date = cursor
  ) loop
    counted := counted + 1;
    cursor := cursor - 1;
    exit when counted > 400;
  end loop;
  return counted;
end;
$$;

create or replace function public.coin_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'missing', false, 'balance', 0, 'today', 0, 'cap', 150, 'items', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'ok', true,
    'missing', false,
    'balance', public.coin_balance_of(uid),
    'today', public.coin_earned_today(uid),
    'cap', 150,
    'items', coalesce((
      select jsonb_agg(item_id order by item_id)
      from public.coin_purchases
      where user_id = uid
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.award_coins(p_reason text, p_source_key text, p_percent integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  reason text := lower(btrim(coalesce(p_reason, '')));
  source_key text := left(btrim(coalesce(p_source_key, '')), 120);
  base integer := 0;
  room integer := 0;
  give integer := 0;
  days integer := 0;
  mark integer := 7;
  awarded integer := 0;
  inserted uuid;
  today date := public.coin_madrid_today();
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'missing', false, 'awarded', 0, 'balance', 0);
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if reason = 'daily' then
    source_key := 'daily:' || today::text;
    base := 20;
  elsif reason = 'situation' then
    if source_key !~ '^situation:[a-z0-9-]{1,40}$' then
      return jsonb_build_object('ok', false, 'missing', false, 'awarded', 0, 'balance', public.coin_balance_of(uid));
    end if;
    base := 15;
  elsif reason = 'exercise' then
    if char_length(source_key) < 3 then
      return jsonb_build_object('ok', false, 'missing', false, 'awarded', 0, 'balance', public.coin_balance_of(uid));
    end if;
    base := case when coalesce(p_percent, 0) >= 80 then 15 else 10 end;
  elsif reason = 'streak' then
    days := public.coin_streak_days();
    while mark <= days loop
      source_key := 'streak-' || mark::text;
      room := 150 - public.coin_earned_today(uid);
      if room > 0 and not exists (
        select 1 from public.coin_ledger where user_id = uid and coin_ledger.source_key = source_key
      ) then
        give := least(50, room);
        insert into public.coin_ledger (user_id, amount, reason, source_key)
        values (uid, give, 'streak', source_key)
        on conflict (user_id, source_key) do nothing
        returning id into inserted;
        if inserted is not null then
          awarded := awarded + give;
        end if;
      end if;
      mark := mark + 7;
    end loop;
    return jsonb_build_object(
      'ok', true,
      'missing', false,
      'awarded', awarded,
      'duplicate', awarded = 0,
      'capped', awarded = 0 and days >= 7,
      'balance', public.coin_balance_of(uid),
      'today', public.coin_earned_today(uid),
      'cap', 150
    );
  else
    return jsonb_build_object('ok', false, 'missing', false, 'awarded', 0, 'balance', public.coin_balance_of(uid));
  end if;

  if exists (select 1 from public.coin_ledger where user_id = uid and coin_ledger.source_key = source_key) then
    return jsonb_build_object(
      'ok', true, 'missing', false, 'awarded', 0, 'duplicate', true, 'capped', false,
      'balance', public.coin_balance_of(uid), 'today', public.coin_earned_today(uid), 'cap', 150
    );
  end if;
  room := 150 - public.coin_earned_today(uid);
  if room <= 0 then
    return jsonb_build_object(
      'ok', true, 'missing', false, 'awarded', 0, 'duplicate', false, 'capped', true,
      'balance', public.coin_balance_of(uid), 'today', public.coin_earned_today(uid), 'cap', 150
    );
  end if;
  give := least(base, room);
  insert into public.coin_ledger (user_id, amount, reason, source_key)
  values (uid, give, reason, source_key);
  return jsonb_build_object(
    'ok', true,
    'missing', false,
    'awarded', give,
    'duplicate', false,
    'capped', give < base,
    'balance', public.coin_balance_of(uid),
    'today', public.coin_earned_today(uid),
    'cap', 150
  );
end;
$$;

create or replace function public.spend_coins(p_kind text, p_item text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  kind text := lower(btrim(coalesce(p_kind, '')));
  item text := left(btrim(coalesce(p_item, '')), 40);
  price integer := 0;
  source_key text := '';
  reason text := '';
  balance integer := 0;
  today date := public.coin_madrid_today();
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'missing', false, 'spent', 0, 'balance', 0);
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if kind = 'cafe' then
    price := 8;
    reason := 'cafe';
    source_key := 'cafe:' || today::text;
  elsif kind = 'shop' then
    price := case item
      when 'streak-protector' then 40
      when 'wallpaper-teal' then 25
      when 'titlebar-navy' then 25
      when 'frame-gold' then 30
      when 'situation-b2' then 60
      else 0
    end;
    if price = 0 then
      return jsonb_build_object('ok', false, 'missing', false, 'spent', 0, 'balance', public.coin_balance_of(uid));
    end if;
    if exists (select 1 from public.coin_purchases where user_id = uid and item_id = item) then
      return jsonb_build_object(
        'ok', true, 'missing', false, 'spent', 0, 'duplicate', true, 'short', false,
        'balance', public.coin_balance_of(uid), 'items', coalesce((
          select jsonb_agg(item_id) from public.coin_purchases where user_id = uid
        ), '[]'::jsonb)
      );
    end if;
    reason := 'shop';
    source_key := 'shop:' || item;
  else
    return jsonb_build_object('ok', false, 'missing', false, 'spent', 0, 'balance', public.coin_balance_of(uid));
  end if;

  if exists (select 1 from public.coin_ledger where user_id = uid and coin_ledger.source_key = source_key) then
    return jsonb_build_object(
      'ok', true, 'missing', false, 'spent', 0, 'duplicate', true, 'short', false,
      'balance', public.coin_balance_of(uid)
    );
  end if;
  balance := public.coin_balance_of(uid);
  if balance < price then
    return jsonb_build_object(
      'ok', false, 'missing', false, 'spent', 0, 'duplicate', false, 'short', true,
      'balance', balance, 'price', price
    );
  end if;
  insert into public.coin_ledger (user_id, amount, reason, source_key)
  values (uid, -price, reason, source_key);
  if kind = 'shop' then
    insert into public.coin_purchases (user_id, item_id) values (uid, item)
    on conflict (user_id, item_id) do nothing;
  end if;
  return jsonb_build_object(
    'ok', true,
    'missing', false,
    'spent', price,
    'duplicate', false,
    'short', false,
    'balance', public.coin_balance_of(uid),
    'items', coalesce((
      select jsonb_agg(item_id order by item_id) from public.coin_purchases where user_id = uid
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.coin_madrid_today() from public;
revoke all on function public.coin_balance_of(uuid) from public, anon, authenticated;
revoke all on function public.coin_earned_today(uuid) from public, anon, authenticated;
revoke all on function public.coin_streak_days() from public, anon, authenticated;
revoke all on function public.coin_state() from public, anon, authenticated;
revoke all on function public.award_coins(text, text, integer) from public, anon, authenticated;
revoke all on function public.spend_coins(text, text) from public, anon, authenticated;

grant execute on function public.coin_state() to authenticated;
grant execute on function public.award_coins(text, text, integer) to authenticated;
grant execute on function public.spend_coins(text, text) to authenticated;
