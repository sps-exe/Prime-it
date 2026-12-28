-- Automatic UPI: each buyer pays an amount nobody else is waiting on, and the owner's phone forwards
-- the bank's SMS. Only the server may touch any of this. Safe to run more than once.
create table if not exists public.upi_phone (
  id boolean primary key default true check (id),
  key text not null default replace(gen_random_uuid()::text, '-', ''),
  last_seen timestamptz
);
insert into public.upi_phone default values on conflict do nothing;
create table if not exists public.upi_orders (
  user_id uuid primary key references auth.users on delete cascade,
  paise int not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.upi_payments (
  ref text primary key,
  paise int not null,
  user_id uuid,
  at timestamptz not null default now()
);
alter table public.upi_phone enable row level security;
alter table public.upi_orders enable row level security;
alter table public.upi_payments enable row level security;
revoke all on public.upi_phone, public.upi_orders, public.upi_payments from anon, authenticated;

-- The amount this buyer should pay: 398.01 to 398.99, never above the advertised 399.
-- shortcut: 99 buyers can be waiting in one week; widen the range if that is ever too few.
create or replace function public.upi_order(p_user uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  delete from public.upi_orders where created_at < now() - interval '7 days';
  select paise into v from public.upi_orders where user_id = p_user;
  if v is not null then return v; end if;
  select n into v from generate_series(39801, 39899) n
    where not exists (select 1 from public.upi_orders o where o.paise = n) order by random() limit 1;
  insert into public.upi_orders (user_id, paise) values (p_user, v);
  return v;
end;
$$;

-- Money arrived. Each bank reference counts once.
create or replace function public.upi_paid(p_ref text, p_paise int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  insert into public.upi_payments (ref, paise) values (p_ref, p_paise) on conflict do nothing;
  if not found then return false; end if;
  delete from public.upi_orders where paise = p_paise and created_at > now() - interval '7 days' returning user_id into v;
  if v is null then return false; end if;
  update public.upi_payments set user_id = v where ref = p_ref;
  insert into public.subscriptions (id, status, variant_id, order_id, renews_at, updated_at)
  values (v, 'active', 'lifetime_license', p_ref, null, now())
  on conflict (id) do update set status = 'active', variant_id = 'lifetime_license', order_id = p_ref, renews_at = null, updated_at = now();
  return true;
end;
$$;
revoke all on function public.upi_order(uuid), public.upi_paid(text, int) from public, anon, authenticated;
grant execute on function public.upi_order(uuid), public.upi_paid(text, int) to service_role;
