begin;

drop policy if exists network_submissions_insert_customer_address
  on public.network_submissions;

create or replace function public.submit_customer_delivery_address(
  p_name text,
  p_location_type text,
  p_address text,
  p_latitude numeric,
  p_longitude numeric
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_location_id integer;
  v_x integer;
  v_y integer;
begin
  if auth.uid() is null or not private.has_role('CUSTOMER') then
    raise exception using errcode = '42501', message = 'Customer role is required.';
  end if;

  if p_location_type is null or p_location_type not in ('HOME', 'OFFICE') then
    raise exception using errcode = '22023', message = 'Customer addresses must be a home or office.';
  end if;

  if nullif(btrim(p_name), '') is null or nullif(btrim(p_address), '') is null then
    raise exception using errcode = '22023', message = 'Enter a name and address.';
  end if;

  if p_latitude is null or p_longitude is null
    or p_latitude not between 18.89395643371942 and 19.270176667777736
    or p_longitude not between 72.77633295153348 and 72.97973149704592 then
    raise exception using errcode = '22023', message = 'Choose a location within Greater Mumbai.';
  end if;

  if exists (
    select 1
    from public.locations as l
    where lower(l.name) = lower(btrim(p_name))
      and l.type = p_location_type
  ) then
    raise exception using errcode = '23505', message = 'A location with this name and type already exists.';
  end if;

  v_x := greatest(20, least(880, round(20 + (p_longitude - 72.6) * 1433.333)::integer));
  v_y := greatest(20, least(540, round(20 + (19.35 - p_latitude) * 866.667)::integer));

  insert into public.locations (
    name, type, x, y, address, latitude, longitude, created_by
  ) values (
    btrim(p_name),
    p_location_type,
    v_x,
    v_y,
    btrim(p_address),
    p_latitude,
    p_longitude,
    auth.uid()
  )
  returning id into v_location_id;

  return v_location_id;
end;
$$;

revoke all on function public.submit_customer_delivery_address(text, text, text, numeric, numeric)
  from public, anon, authenticated;
grant execute on function public.submit_customer_delivery_address(text, text, text, numeric, numeric)
  to authenticated;

commit;
