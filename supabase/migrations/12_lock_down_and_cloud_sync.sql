-- Closes the holes left by 04, 06, 07 and 10, and adds the table behind "Cloud sync & backup".
-- NOT yet applied to the live project. Safe to run more than once.

-- 1. Nobody can give themselves Pro: only the key function and the payment webhook write subscriptions.
drop policy if exists "Users can insert own subscription" on public.subscriptions;
drop policy if exists "Users can update own subscription" on public.subscriptions;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

-- Profiles hold email addresses and were readable by anyone. Your own row stays readable.
do $$ begin
  if to_regclass('public.profiles') is not null then
    drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
    revoke all on public.profiles from anon;
  end if;
end $$;

-- 2. Licence keys cannot be listed, read or changed by the app.
drop policy if exists "Enable read access for all users" on public.license_keys;
drop policy if exists "Authenticated users can claim keys" on public.license_keys;
revoke all on public.license_keys from anon, authenticated;

-- 3. The public test keys, and any Pro they gave away.
update public.subscriptions set status = 'revoked'
  where id in (select user_id from public.license_keys where key in ('TEST-KEY-123', 'PRO-2024-ABCD') and user_id is not null);
delete from public.license_keys where key in ('TEST-KEY-123', 'PRO-2024-ABCD');

-- 4. A key is claimed only for the person who is signed in.
drop function if exists public.claim_license_key(text);
drop function if exists public.claim_license_key(text, uuid);
create function public.claim_license_key(p_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  update public.license_keys set status = 'used', user_id = auth.uid(), used_at = now()
    where key = p_key and status = 'active';
  if not found then
    return false;
  end if;

  insert into public.subscriptions (id, status, variant_id, renews_at, updated_at)
  values (auth.uid(), 'active', 'lifetime_license', null, now())
  on conflict (id) do update
    set status = 'active', variant_id = 'lifetime_license', renews_at = null, updated_at = now();
  return true;
end;
$$;
revoke all on function public.claim_license_key(text) from public, anon;
grant execute on function public.claim_license_key(text) to authenticated;

-- 5. You can only ask about your own plan.
create or replace function public.check_subscription(p_user_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select coalesce(
    (select jsonb_build_object('status', s.status, 'variant_id', s.variant_id)
       from public.subscriptions s where s.id = p_user_id and s.id = auth.uid()),
    jsonb_build_object('status', 'none'));
$$;
revoke all on function public.check_subscription(uuid) from public, anon;
grant execute on function public.check_subscription(uuid) to authenticated;

-- 6. Cloud sync: one row per person. Reading your own copy is always allowed; writing needs Pro.
create table if not exists public.user_data (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint user_data_size check (pg_column_size(data) < 5000000)
);
alter table public.user_data enable row level security;
grant select, insert, update, delete on public.user_data to authenticated;
revoke all on public.user_data from anon;

drop policy if exists "Read own data" on public.user_data;
create policy "Read own data" on public.user_data for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Pro saves own data" on public.user_data;
create policy "Pro saves own data" on public.user_data for insert to authenticated with check (
  auth.uid() = user_id and exists (select 1 from public.subscriptions s where s.id = auth.uid() and s.status = 'active'));
drop policy if exists "Pro updates own data" on public.user_data;
create policy "Pro updates own data" on public.user_data for update to authenticated using (auth.uid() = user_id) with check (
  auth.uid() = user_id and exists (select 1 from public.subscriptions s where s.id = auth.uid() and s.status = 'active'));
drop policy if exists "Delete own data" on public.user_data;
create policy "Delete own data" on public.user_data for delete to authenticated using (auth.uid() = user_id);
