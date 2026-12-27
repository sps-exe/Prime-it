-- Smaller warnings from Supabase's security scan. Safe to run more than once.
-- Sign-up trigger functions are for the database only, not for the public API.
do $$ begin
  if to_regprocedure('public.handle_new_user()') is not null then
    revoke all on function public.handle_new_user() from public, anon, authenticated;
    alter function public.handle_new_user() set search_path = '';
  end if;
  if to_regprocedure('public.handle_updated_at()') is not null then
    alter function public.handle_updated_at() set search_path = '';
  end if;
end $$;

-- Nothing is read without signing in.
do $$ declare t text; begin
  foreach t in array array['tasks', 'lists', 'focus_sessions', 'user_settings'] loop
    if to_regclass('public.' || t) is not null then execute format('revoke all on public.%I from anon', t); end if;
  end loop;
end $$;
