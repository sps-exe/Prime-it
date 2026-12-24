-- Function to check subscription status (bypasses RLS)
create or replace function public.check_subscription(p_user_id uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'status', s.status,
    'variant_id', s.variant_id
  ) into v_result
  from public.subscriptions s
  where s.id = p_user_id;

  if v_result is null then
    return jsonb_build_object('status', 'none');
  end if;

  return v_result;
end;
$$;

