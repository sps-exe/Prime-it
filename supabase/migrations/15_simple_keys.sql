-- Payment is checked by the owner again: the automatic UPI tables go, and one line makes a key.
drop function if exists public.upi_order(uuid);
drop function if exists public.upi_paid(text, int);
drop table if exists public.upi_phone, public.upi_orders, public.upi_payments;

-- The owner runs `select new_key();` in the Supabase SQL editor and emails the result to the buyer.
create or replace function public.new_key() returns text
language sql set search_path = '' as $$
  insert into public.license_keys (key)
  select 'PRO-' || substr(k, 1, 4) || '-' || substr(k, 5, 4) || '-' || substr(k, 9, 4)
    from (select upper(replace(gen_random_uuid()::text, '-', '')) as k) g
  returning key;
$$;
revoke all on function public.new_key() from public, anon, authenticated;
