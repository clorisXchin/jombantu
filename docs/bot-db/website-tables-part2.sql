-- PART 2 of 2: run after part 1, in the SQL Editor of project ombphuwvniofspmtmnlj.
-- Adds the website's tables (from drizzle/migrations 0000 + 0001) to the Jom Bantu project,
-- adjusted so nothing the Telegram bot uses is changed:
--   * user_roles already exists -> only adds missing columns + a unique index
--   * the sign-up trigger has its own name, so any existing one keeps working
--   * no fake seed data (sample donations / wishlist numbers / invite codes are left out)
--   * random codes use md5(random()) so no extra extension is needed
-- Safe to run more than once.

-- ---------- Roles ----------
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null
);
alter table public.user_roles add column if not exists ngo_slug text;
alter table public.user_roles add column if not exists created_at timestamptz not null default now();
create unique index if not exists user_roles_user_id_role_uidx on public.user_roles (user_id, role);
create index if not exists user_roles_user_id_idx on public.user_roles (user_id);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
drop policy if exists "Website: users read own roles" on public.user_roles;
create policy "Website: users read own roles" on public.user_roles
  for select to authenticated using ((select auth.uid()) = user_id);

-- has_role(user, role): only create it if the project doesn't already have one
-- (the bot's site may already define it; replacing it can fail, so we keep the existing one).
do $do$
begin
  if to_regprocedure('public.has_role(uuid, public.app_role)') is null then
    execute $f$
      create function public.has_role(_user_id uuid, _role public.app_role)
      returns boolean language sql stable security definer set search_path = public as $b$
        select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
      $b$
    $f$;
  end if;
end
$do$;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- ---------- Profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  email text not null default '',
  phone text not null default '',
  avatar_url text,
  verified_hours numeric(6,2) not null default 0,
  streak_months integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- New sign-ups get a profile and the 'volunteer' role (own trigger name; any existing trigger is untouched)
create or replace function public.handle_new_website_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name',
             split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'volunteer')
  on conflict (user_id, role) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_website on auth.users;
create trigger on_auth_user_created_website
  after insert on auth.users for each row execute function public.handle_new_website_user();

-- Existing accounts get a profile too
insert into public.profiles (id, display_name, email)
select u.id, split_part(coalesce(u.email, ''), '@', 1), coalesce(u.email, '') from auth.users u
on conflict (id) do nothing;

-- ---------- NGO invitations (empty; no fake codes) ----------
create table if not exists public.ngo_invitations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  ngo_slug text not null,
  ngo_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant all on public.ngo_invitations to service_role;
alter table public.ngo_invitations enable row level security;

-- ---------- Volunteer bookings (website calendar) ----------
create table if not exists public.volunteer_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  volunteer_name text not null default '',
  volunteer_email text not null default '',
  ngo_slug text not null,
  ngo_name text not null,
  ngo_category text not null,
  shift_date date not null,
  time_slot text not null,
  duration_hours numeric(4,2) not null default 2.0,
  task_title text not null,
  status text not null default 'confirmed',
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  ngo_confirmed boolean not null default false,
  qr_token text not null default substr(md5(random()::text || clock_timestamp()::text), 1, 16),
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists volunteer_bookings_user_date_idx on public.volunteer_bookings (user_id, shift_date);
create index if not exists volunteer_bookings_ngo_date_idx on public.volunteer_bookings (ngo_slug, shift_date);
grant select, insert, update, delete on public.volunteer_bookings to authenticated;
grant all on public.volunteer_bookings to service_role;
alter table public.volunteer_bookings enable row level security;
drop policy if exists "Volunteers and NGOs can view bookings" on public.volunteer_bookings;
create policy "Volunteers and NGOs can view bookings" on public.volunteer_bookings
  for select to authenticated using (
    (select auth.uid()) = user_id
    or (select public.has_role((select auth.uid()), 'ngo'))
    or (select public.has_role((select auth.uid()), 'admin')));
drop policy if exists "Volunteers can create own bookings" on public.volunteer_bookings;
create policy "Volunteers can create own bookings" on public.volunteer_bookings
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Volunteers and NGOs can update bookings" on public.volunteer_bookings;
create policy "Volunteers and NGOs can update bookings" on public.volunteer_bookings
  for update to authenticated
  using ((select auth.uid()) = user_id
    or (select public.has_role((select auth.uid()), 'ngo'))
    or (select public.has_role((select auth.uid()), 'admin')))
  with check ((select auth.uid()) = user_id
    or (select public.has_role((select auth.uid()), 'ngo'))
    or (select public.has_role((select auth.uid()), 'admin')));
drop policy if exists "Volunteers can delete own bookings" on public.volunteer_bookings;
create policy "Volunteers can delete own bookings" on public.volunteer_bookings
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------- Wishlists (empty; NGOs add real items) ----------
create table if not exists public.ngo_wishlist_items (
  id uuid primary key default gen_random_uuid(),
  ngo_slug text not null,
  item_name text not null,
  category text not null default 'Essentials',
  size_or_spec text not null default '',
  condition text not null default 'New only',
  unit text not null default 'units',
  quantity_needed integer not null,
  quantity_pledged integer not null default 0,
  quantity_received integer not null default 0,
  dropoff_hours text not null default 'Daily 09:00 – 17:00',
  is_urgent boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ngo_wishlist_items_ngo_slug_idx on public.ngo_wishlist_items (ngo_slug);
grant select on public.ngo_wishlist_items to anon;
grant select, insert, update, delete on public.ngo_wishlist_items to authenticated;
grant all on public.ngo_wishlist_items to service_role;
alter table public.ngo_wishlist_items enable row level security;
drop policy if exists "Anyone can view live wishlist items" on public.ngo_wishlist_items;
create policy "Anyone can view live wishlist items" on public.ngo_wishlist_items
  for select to anon, authenticated using (true);
drop policy if exists "NGOs can insert wishlist items" on public.ngo_wishlist_items;
create policy "NGOs can insert wishlist items" on public.ngo_wishlist_items
  for insert to authenticated with check (
    (select public.has_role((select auth.uid()), 'ngo')) or (select public.has_role((select auth.uid()), 'admin')));
drop policy if exists "NGOs can update wishlist items" on public.ngo_wishlist_items;
create policy "NGOs can update wishlist items" on public.ngo_wishlist_items
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'ngo')) or (select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'ngo')) or (select public.has_role((select auth.uid()), 'admin')));
drop policy if exists "NGOs can delete wishlist items" on public.ngo_wishlist_items;
create policy "NGOs can delete wishlist items" on public.ngo_wishlist_items
  for delete to authenticated using (
    (select public.has_role((select auth.uid()), 'ngo')) or (select public.has_role((select auth.uid()), 'admin')));

-- ---------- Pledges ----------
create table if not exists public.item_pledges (
  id uuid primary key default gen_random_uuid(),
  wishlist_item_id uuid not null references public.ngo_wishlist_items(id) on delete cascade,
  ngo_slug text not null,
  ngo_name text not null,
  item_name text not null,
  category text not null default 'Essentials',
  unit text not null default 'units',
  donor_user_id uuid,
  donor_name text not null default 'Community Donor',
  quantity_pledged integer not null,
  quantity_received integer not null default 0,
  status text not null default 'pledged',
  pledge_code text not null unique default ('HUL-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6))),
  received_at timestamptz,
  expires_at timestamptz not null default (now() + interval '3 days'),
  created_at timestamptz not null default now()
);
create index if not exists item_pledges_ngo_created_idx on public.item_pledges (ngo_slug, created_at desc);
create index if not exists item_pledges_donor_created_idx on public.item_pledges (donor_user_id, created_at desc);
create index if not exists item_pledges_wishlist_idx on public.item_pledges (wishlist_item_id);
grant select, insert, update on public.item_pledges to authenticated;
grant all on public.item_pledges to service_role;
alter table public.item_pledges enable row level security;
drop policy if exists "Donors and NGOs can view pledges" on public.item_pledges;
create policy "Donors and NGOs can view pledges" on public.item_pledges
  for select to authenticated using (
    (select auth.uid()) = donor_user_id
    or (select public.has_role((select auth.uid()), 'ngo'))
    or (select public.has_role((select auth.uid()), 'admin')));
drop policy if exists "Authenticated donors can create pledges" on public.item_pledges;
create policy "Authenticated donors can create pledges" on public.item_pledges
  for insert to authenticated with check ((select auth.uid()) = donor_user_id);
drop policy if exists "NGOs can update pledge receipt status" on public.item_pledges;
create policy "NGOs can update pledge receipt status" on public.item_pledges
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'ngo')) or (select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'ngo')) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.pledge_wishlist_item(
  _wishlist_item_id uuid, _ngo_name text, _quantity integer, _donor_name text)
returns public.item_pledges language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _item public.ngo_wishlist_items%rowtype;
  _remaining integer;
  _pledge public.item_pledges%rowtype;
begin
  if _uid is null then raise exception 'Authentication required'; end if;
  if _quantity is null or _quantity <= 0 then raise exception 'Quantity must be positive'; end if;
  select * into _item from public.ngo_wishlist_items where id = _wishlist_item_id for update;
  if not found then raise exception 'Wishlist item not found'; end if;
  _remaining := greatest(_item.quantity_needed - _item.quantity_pledged, 0);
  if _quantity > _remaining then
    raise exception 'Quantity exceeds remaining needed amount (%)', _remaining;
  end if;
  update public.ngo_wishlist_items set quantity_pledged = quantity_pledged + _quantity where id = _wishlist_item_id;
  insert into public.item_pledges (wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit,
    donor_user_id, donor_name, quantity_pledged, status)
  values (_item.id, _item.ngo_slug, _ngo_name, _item.item_name, _item.category, _item.unit,
    _uid, coalesce(nullif(trim(_donor_name), ''), 'Community Donor'), _quantity, 'pledged')
  returning * into _pledge;
  return _pledge;
end;
$$;
revoke execute on function public.pledge_wishlist_item(uuid, text, integer, text) from public, anon;
grant execute on function public.pledge_wishlist_item(uuid, text, integer, text) to authenticated, service_role;

create or replace function public.confirm_pledge_received(_pledge_id uuid, _received_qty integer)
returns public.item_pledges language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _pledge public.item_pledges%rowtype;
  _delta integer;
begin
  if _uid is null or not (public.has_role(_uid, 'ngo') or public.has_role(_uid, 'admin')) then
    raise exception 'NGO coordinator access required';
  end if;
  if _received_qty is null or _received_qty <= 0 then raise exception 'Received quantity must be positive'; end if;
  select * into _pledge from public.item_pledges where id = _pledge_id for update;
  if not found then raise exception 'Pledge not found'; end if;
  _delta := _received_qty - _pledge.quantity_received;
  update public.item_pledges set quantity_received = _received_qty, status = 'received', received_at = now()
  where id = _pledge_id returning * into _pledge;
  update public.ngo_wishlist_items set quantity_received = greatest(quantity_received + _delta, 0)
  where id = _pledge.wishlist_item_id;
  return _pledge;
end;
$$;
revoke execute on function public.confirm_pledge_received(uuid, integer) from public, anon;
grant execute on function public.confirm_pledge_received(uuid, integer) to authenticated, service_role;

-- ---------- NGO registrations (website) ----------
create table if not exists public.ngo_organizations (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null unique,
  ngo_slug text not null unique,
  ngo_name text not null,
  category text not null default 'Community Welfare',
  clbg_registration_id text not null,
  pic_name text not null,
  phone text not null,
  email text not null,
  description text not null,
  official_url text not null default '',
  verification_status text not null default 'registered',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ngo_organizations_owner_idx on public.ngo_organizations (owner_user_id);
grant select, insert, update on public.ngo_organizations to authenticated;
grant all on public.ngo_organizations to service_role;
alter table public.ngo_organizations enable row level security;
drop policy if exists "NGO owners can view own organization" on public.ngo_organizations;
create policy "NGO owners can view own organization" on public.ngo_organizations
  for select to authenticated using (
    (select auth.uid()) = owner_user_id or (select public.has_role((select auth.uid()), 'admin')));
drop policy if exists "NGO owners can insert own organization" on public.ngo_organizations;
create policy "NGO owners can insert own organization" on public.ngo_organizations
  for insert to authenticated with check ((select auth.uid()) = owner_user_id);
drop policy if exists "NGO owners can update own organization" on public.ngo_organizations;
create policy "NGO owners can update own organization" on public.ngo_organizations
  for update to authenticated using ((select auth.uid()) = owner_user_id)
  with check ((select auth.uid()) = owner_user_id);
