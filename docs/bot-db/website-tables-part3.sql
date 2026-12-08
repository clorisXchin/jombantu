-- PART 3 of 3: run after parts 1 and 2, in the SQL Editor of project ombphuwvniofspmtmnlj.
-- Three small database functions so the website needs NO secret key (works on Vercel):
--   register_ngo_organization  -> NGO registration (was a server function using the admin key)
--   create_telegram_link_code  -> random /start code for the signed-in NGO
--   telegram_link_status       -> "is my Telegram linked yet?"
-- Each one only acts for the signed-in user (auth.uid()). Safe to run more than once.

create extension if not exists pgcrypto with schema extensions;

-- ---------- NGO registration ----------
create or replace function public.register_ngo_organization(
  _ngo_slug text, _ngo_name text, _category text, _clbg_registration_id text, _pic_name text,
  _phone text, _email text, _description text, _official_url text)
returns public.ngo_organizations
language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _org public.ngo_organizations%rowtype;
begin
  if _uid is null then raise exception 'Please sign in first.'; end if;

  insert into public.ngo_organizations as o (
    owner_user_id, ngo_slug, ngo_name, category, clbg_registration_id, pic_name,
    phone, email, description, official_url, verification_status, updated_at)
  values (
    _uid, coalesce(nullif(trim(_ngo_slug), ''), 'ngo-' || left(_uid::text, 8)),
    coalesce(_ngo_name, ''), coalesce(nullif(_category, ''), 'Community Welfare'),
    coalesce(_clbg_registration_id, ''), coalesce(_pic_name, ''), coalesce(_phone, ''),
    coalesce(_email, ''), coalesce(_description, ''), coalesce(_official_url, ''), 'registered', now())
  on conflict (owner_user_id) do update set   -- keeps the NGO's existing slug
    ngo_name = excluded.ngo_name, category = excluded.category,
    clbg_registration_id = excluded.clbg_registration_id, pic_name = excluded.pic_name,
    phone = excluded.phone, email = excluded.email, description = excluded.description,
    official_url = excluded.official_url, verification_status = 'registered', updated_at = now()
  returning * into _org;

  insert into public.user_roles (user_id, role, ngo_slug) values (_uid, 'ngo', _org.ngo_slug)
  on conflict (user_id, role) do update set ngo_slug = excluded.ngo_slug;

  return _org;
end;
$$;
revoke execute on function public.register_ngo_organization(text, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.register_ngo_organization(text, text, text, text, text, text, text, text, text) to authenticated;

-- ---------- Telegram link code ----------
-- Makes / updates the same NGO in the bot's "ngos" table (owner_id = website user)
-- and returns a one-time 6-character code, valid 30 minutes, for /start CODE.
create or replace function public.create_telegram_link_code(_category text, _address text)
returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  _uid uuid := auth.uid();
  _org public.ngo_organizations%rowtype;
  _ngo_id uuid;
  _linked boolean;
  _alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- no 0/O/1/I
  _bytes bytea;
  _code text;
  _expires timestamptz := now() + interval '30 minutes';
  _i int;
begin
  if _uid is null then raise exception 'not_signed_in'; end if;
  select * into _org from public.ngo_organizations where owner_user_id = _uid;
  if not found then raise exception 'no_ngo'; end if;
  if _category not in ('Children''s home', 'Elderly home', 'Animal shelter', 'Food bank', 'Environment', 'Flood relief') then
    raise exception 'bad_category';
  end if;

  insert into public.ngos as n (owner_id, name, category, address, registration_no, status)
  values (_uid, _org.ngo_name, _category, left(coalesce(trim(_address), ''), 200),
          _org.clbg_registration_id,
          case when _org.verification_status = 'registered' then 'registered' else 'pending' end)
  on conflict (owner_id) do update set
    name = excluded.name, category = excluded.category, address = excluded.address,
    registration_no = excluded.registration_no, status = excluded.status
  returning n.id, (n.telegram_user_id is not null) into _ngo_id, _linked;

  delete from public.link_codes where ngo_id = _ngo_id;

  for _attempt in 1..5 loop
    _bytes := gen_random_bytes(6);
    _code := '';
    for _i in 0..5 loop
      _code := _code || substr(_alphabet, (get_byte(_bytes, _i) % 32) + 1, 1);
    end loop;
    begin
      insert into public.link_codes (ngo_id, code, expires_at) values (_ngo_id, _code, _expires);
      return json_build_object('code', _code, 'expires_at', _expires,
                               'ngo_name', _org.ngo_name, 'telegram_linked', _linked);
    exception when unique_violation then
      -- code already taken; try another
    end;
  end loop;
  raise exception 'code_failed';
end;
$$;
revoke execute on function public.create_telegram_link_code(text, text) from public, anon;
grant execute on function public.create_telegram_link_code(text, text) to authenticated;

create or replace function public.telegram_link_status()
returns json
language plpgsql stable security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _org public.ngo_organizations%rowtype;
begin
  if _uid is null then raise exception 'not_signed_in'; end if;
  select * into _org from public.ngo_organizations where owner_user_id = _uid;
  if not found then raise exception 'no_ngo'; end if;
  return json_build_object(
    'ngo_name', _org.ngo_name,
    'telegram_linked', exists (select 1 from public.ngos where owner_id = _uid and telegram_user_id is not null));
end;
$$;
revoke execute on function public.telegram_link_status() from public, anon;
grant execute on function public.telegram_link_status() to authenticated;
