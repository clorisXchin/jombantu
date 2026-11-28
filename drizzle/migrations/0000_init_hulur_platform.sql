CREATE TYPE public.app_role AS ENUM ('admin', 'ngo', 'volunteer');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  avatar_url text,
  verified_hours numeric(6,2) NOT NULL DEFAULT 0,
  streak_months integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  ngo_slug text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'volunteer')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.ngo_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  ngo_slug text NOT NULL,
  ngo_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.ngo_invitations TO service_role;
ALTER TABLE public.ngo_invitations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.volunteer_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  volunteer_name text NOT NULL DEFAULT '',
  volunteer_email text NOT NULL DEFAULT '',
  ngo_slug text NOT NULL,
  ngo_name text NOT NULL,
  ngo_category text NOT NULL,
  shift_date date NOT NULL,
  time_slot text NOT NULL,
  duration_hours numeric(4,2) NOT NULL DEFAULT 2.0,
  task_title text NOT NULL,
  status text NOT NULL DEFAULT 'confirmed',
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  ngo_confirmed boolean NOT NULL DEFAULT false,
  qr_token text NOT NULL DEFAULT encode(gen_random_bytes(8), 'hex'),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX volunteer_bookings_user_date_idx ON public.volunteer_bookings (user_id, shift_date);
CREATE INDEX volunteer_bookings_ngo_date_idx ON public.volunteer_bookings (ngo_slug, shift_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.volunteer_bookings TO authenticated;
GRANT ALL ON public.volunteer_bookings TO service_role;

ALTER TABLE public.volunteer_bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Volunteers and NGOs can view bookings"
  ON public.volunteer_bookings FOR SELECT TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

CREATE POLICY "Volunteers can create own bookings"
  ON public.volunteer_bookings FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Volunteers and NGOs can update bookings"
  ON public.volunteer_bookings FOR UPDATE TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  )
  WITH CHECK (
    (select auth.uid()) = user_id
    OR (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

CREATE POLICY "Volunteers can delete own bookings"
  ON public.volunteer_bookings FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE TABLE public.ngo_wishlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ngo_slug text NOT NULL,
  item_name text NOT NULL,
  category text NOT NULL DEFAULT 'Essentials',
  size_or_spec text NOT NULL DEFAULT '',
  condition text NOT NULL DEFAULT 'New only',
  unit text NOT NULL DEFAULT 'units',
  quantity_needed integer NOT NULL,
  quantity_pledged integer NOT NULL DEFAULT 0,
  quantity_received integer NOT NULL DEFAULT 0,
  dropoff_hours text NOT NULL DEFAULT 'Daily 09:00 – 17:00',
  is_urgent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ngo_wishlist_items_ngo_slug_idx ON public.ngo_wishlist_items (ngo_slug);

GRANT SELECT ON public.ngo_wishlist_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ngo_wishlist_items TO authenticated;
GRANT ALL ON public.ngo_wishlist_items TO service_role;

ALTER TABLE public.ngo_wishlist_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view live wishlist items"
  ON public.ngo_wishlist_items FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "NGOs can insert wishlist items"
  ON public.ngo_wishlist_items FOR INSERT TO authenticated
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

CREATE POLICY "NGOs can update wishlist items"
  ON public.ngo_wishlist_items FOR UPDATE TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  )
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

CREATE POLICY "NGOs can delete wishlist items"
  ON public.ngo_wishlist_items FOR DELETE TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

CREATE TABLE public.item_pledges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_item_id uuid NOT NULL REFERENCES public.ngo_wishlist_items(id) ON DELETE CASCADE,
  ngo_slug text NOT NULL,
  ngo_name text NOT NULL,
  item_name text NOT NULL,
  category text NOT NULL DEFAULT 'Essentials',
  unit text NOT NULL DEFAULT 'units',
  donor_user_id uuid,
  donor_name text NOT NULL DEFAULT 'Community Donor',
  quantity_pledged integer NOT NULL,
  quantity_received integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pledged',
  pledge_code text NOT NULL UNIQUE DEFAULT ('HUL-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6))),
  received_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '3 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX item_pledges_ngo_created_idx ON public.item_pledges (ngo_slug, created_at DESC);
CREATE INDEX item_pledges_donor_created_idx ON public.item_pledges (donor_user_id, created_at DESC);
CREATE INDEX item_pledges_wishlist_idx ON public.item_pledges (wishlist_item_id);

GRANT SELECT, INSERT, UPDATE ON public.item_pledges TO authenticated;
GRANT ALL ON public.item_pledges TO service_role;

ALTER TABLE public.item_pledges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Donors and NGOs can view pledges"
  ON public.item_pledges FOR SELECT TO authenticated
  USING (
    (select auth.uid()) = donor_user_id
    OR (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

CREATE POLICY "Authenticated donors can create pledges"
  ON public.item_pledges FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = donor_user_id);

CREATE POLICY "NGOs can update pledge receipt status"
  ON public.item_pledges FOR UPDATE TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  )
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'ngo'))
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

CREATE OR REPLACE FUNCTION public.pledge_wishlist_item(
  _wishlist_item_id uuid,
  _ngo_name text,
  _quantity integer,
  _donor_name text
)
RETURNS public.item_pledges
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _item public.ngo_wishlist_items%ROWTYPE;
  _remaining integer;
  _pledge public.item_pledges%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF _quantity IS NULL OR _quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;

  SELECT * INTO _item
  FROM public.ngo_wishlist_items
  WHERE id = _wishlist_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wishlist item not found';
  END IF;

  _remaining := GREATEST(_item.quantity_needed - _item.quantity_pledged, 0);
  IF _quantity > _remaining THEN
    RAISE EXCEPTION 'Quantity exceeds remaining needed amount (%)', _remaining;
  END IF;

  UPDATE public.ngo_wishlist_items
  SET quantity_pledged = quantity_pledged + _quantity
  WHERE id = _wishlist_item_id;

  INSERT INTO public.item_pledges (
    wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit,
    donor_user_id, donor_name, quantity_pledged, status
  )
  VALUES (
    _item.id, _item.ngo_slug, _ngo_name, _item.item_name, _item.category, _item.unit,
    _uid, COALESCE(NULLIF(trim(_donor_name), ''), 'Community Donor'), _quantity, 'pledged'
  )
  RETURNING * INTO _pledge;

  RETURN _pledge;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.pledge_wishlist_item(uuid, text, integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.pledge_wishlist_item(uuid, text, integer, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.confirm_pledge_received(
  _pledge_id uuid,
  _received_qty integer
)
RETURNS public.item_pledges
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _pledge public.item_pledges%ROWTYPE;
  _delta integer;
BEGIN
  IF _uid IS NULL OR NOT (public.has_role(_uid, 'ngo') OR public.has_role(_uid, 'admin')) THEN
    RAISE EXCEPTION 'NGO coordinator access required';
  END IF;

  IF _received_qty IS NULL OR _received_qty <= 0 THEN
    RAISE EXCEPTION 'Received quantity must be positive';
  END IF;

  SELECT * INTO _pledge
  FROM public.item_pledges
  WHERE id = _pledge_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pledge not found';
  END IF;

  _delta := _received_qty - _pledge.quantity_received;

  UPDATE public.item_pledges
  SET quantity_received = _received_qty,
      status = 'received',
      received_at = now()
  WHERE id = _pledge_id
  RETURNING * INTO _pledge;

  UPDATE public.ngo_wishlist_items
  SET quantity_received = GREATEST(quantity_received + _delta, 0)
  WHERE id = _pledge.wishlist_item_id;

  RETURN _pledge;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.confirm_pledge_received(uuid, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.confirm_pledge_received(uuid, integer) TO authenticated, service_role;

-- Seed NGO coordinator invite codes
INSERT INTO public.ngo_invitations (code, ngo_slug, ngo_name) VALUES
  ('HULUR-SS14-NGO', 'rumah-seri-kasih-ss14', 'Rumah Seri Kasih Subang'),
  ('HULUR-USJ1-PAWS', 'subang-paws-haven', 'Subang Paws Haven'),
  ('HULUR-SS15-DAPUR', 'dapur-komuniti-ss15', 'Dapur Komuniti SS15'),
  ('HULUR-USJ9-CARE', 'taman-wira-elderly-sanctuary', 'Taman Wira Elderly Sanctuary');

-- Seed live wishlist items across Subang Jaya NGOs
INSERT INTO public.ngo_wishlist_items (ngo_slug, item_name, category, size_or_spec, condition, unit, quantity_needed, quantity_pledged, quantity_received, dropoff_hours, is_urgent) VALUES
  ('rumah-seri-kasih-ss14', 'Exercise Books (Single-Line)', 'Education', '120 pages, A4', 'New only', 'books', 60, 34, 24, 'Tue–Sun 09:00 – 17:00', true),
  ('rumah-seri-kasih-ss14', 'Milo Activ-Go Refill Pack', 'Nutrition', '2 kg pack', 'New only', 'packs', 15, 11, 8, 'Tue–Sun 09:00 – 17:00', false),
  ('rumah-seri-kasih-ss14', 'Kids Toothpaste & Brushes', 'Hygiene', 'Age 6–12', 'New only', 'sets', 40, 22, 18, 'Tue–Sun 09:00 – 17:00', false),
  ('subang-paws-haven', 'Dry Dog Kibble (Adult)', 'Pet Food', '15 kg sack, chicken/lamb', 'New only', 'sacks', 20, 14, 10, 'Daily 08:30 – 18:00', true),
  ('subang-paws-haven', 'Cat Litter (Clumping)', 'Sanitation', '10 L bag', 'New only', 'bags', 30, 18, 12, 'Daily 08:30 – 18:00', false),
  ('subang-paws-haven', 'Antiseptic Disinfectant', 'Medical', '5 L bottle', 'New only', 'bottles', 12, 6, 5, 'Daily 08:30 – 18:00', true),
  ('dapur-komuniti-ss15', 'Biodegradable Meal Boxes', 'Kitchen', '3-compartment, 50/pack', 'New only', 'packs', 40, 28, 22, 'Mon–Sat 10:00 – 16:00', true),
  ('dapur-komuniti-ss15', 'Cooking Oil (Halal)', 'Food', '5 kg bottle', 'New only', 'bottles', 25, 19, 15, 'Mon–Sat 10:00 – 16:00', false),
  ('taman-wira-elderly-sanctuary', 'Adult Diapers', 'Medical', 'Size L, tape style', 'New only', 'packs', 40, 26, 20, 'Daily 09:00 – 18:00', true),
  ('taman-wira-elderly-sanctuary', 'Ensure Gold Milk Powder', 'Nutrition', '850 g tin, vanilla', 'New only', 'tins', 24, 16, 12, 'Daily 09:00 – 18:00', true),
  ('subang-flood-response-usj19', 'Portable Gas Stoves', 'Disaster Relief', 'Single burner, butane', 'New only', 'units', 15, 7, 5, 'Mon–Sun 08:00 – 20:00', true),
  ('subang-flood-response-usj19', 'Sanitary Pads (Overnight)', 'Hygiene', 'Pack of 16', 'New only', 'packs', 80, 45, 35, 'Mon–Sun 08:00 – 20:00', true),
  ('usj-stray-rescue-collective', 'Kitten Wet Food Pouches', 'Pet Food', '85 g pouch, box of 12', 'New only', 'boxes', 25, 12, 9, 'Tue–Sun 09:00 – 17:00', true),
  ('putra-heights-food-pantry', 'Fragrant White Rice', 'Food', '5 kg bag', 'New only', 'bags', 50, 32, 26, 'Wed–Sun 09:30 – 16:30', false),
  ('sunway-youth-tutoring-hub', 'Scientific Calculators', 'Education', 'Casio FX-570EX or similar', 'New or gently used', 'units', 20, 9, 6, 'Mon–Sat 10:00 – 18:00', false),
  ('ss18-silver-care-villa', 'Bed Underpads (Disposable)', 'Medical', '60x90 cm, pack of 10', 'New only', 'packs', 35, 21, 16, 'Daily 09:00 – 17:00', true);

-- Seed sample historical donation receipts so NGOs immediately see tracking metrics
INSERT INTO public.item_pledges (wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit, donor_user_id, donor_name, quantity_pledged, quantity_received, status, pledge_code, received_at)
SELECT id, ngo_slug, 'Rumah Seri Kasih Subang', item_name, category, unit, NULL, 'Sunway Student Council', 14, 14, 'received', 'HUL-84A21C', now() - interval '6 days'
FROM public.ngo_wishlist_items WHERE ngo_slug = 'rumah-seri-kasih-ss14' AND item_name = 'Exercise Books (Single-Line)' LIMIT 1;

INSERT INTO public.item_pledges (wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit, donor_user_id, donor_name, quantity_pledged, quantity_received, status, pledge_code, received_at)
SELECT id, ngo_slug, 'Rumah Seri Kasih Subang', item_name, category, unit, NULL, 'Taylors Care Club', 10, 10, 'received', 'HUL-92F04B', now() - interval '3 days'
FROM public.ngo_wishlist_items WHERE ngo_slug = 'rumah-seri-kasih-ss14' AND item_name = 'Exercise Books (Single-Line)' LIMIT 1;

INSERT INTO public.item_pledges (wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit, donor_user_id, donor_name, quantity_pledged, quantity_received, status, pledge_code, received_at)
SELECT id, ngo_slug, 'Rumah Seri Kasih Subang', item_name, category, unit, NULL, 'Nurul Aina Binti Karim', 8, 8, 'received', 'HUL-31D88E', now() - interval '2 days'
FROM public.ngo_wishlist_items WHERE ngo_slug = 'rumah-seri-kasih-ss14' AND item_name = 'Milo Activ-Go Refill Pack' LIMIT 1;

INSERT INTO public.item_pledges (wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit, donor_user_id, donor_name, quantity_pledged, quantity_received, status, pledge_code, received_at)
SELECT id, ngo_slug, 'Subang Paws Haven', item_name, category, unit, NULL, 'USJ Pet Lovers Group', 10, 10, 'received', 'HUL-55C19A', now() - interval '4 days'
FROM public.ngo_wishlist_items WHERE ngo_slug = 'subang-paws-haven' AND item_name = 'Dry Dog Kibble (Adult)' LIMIT 1;

INSERT INTO public.item_pledges (wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit, donor_user_id, donor_name, quantity_pledged, quantity_received, status, pledge_code, received_at)
SELECT id, ngo_slug, 'Dapur Komuniti SS15', item_name, category, unit, NULL, 'INTI Subang Volunteers', 22, 22, 'received', 'HUL-77B40D', now() - interval '1 day'
FROM public.ngo_wishlist_items WHERE ngo_slug = 'dapur-komuniti-ss15' AND item_name = 'Biodegradable Meal Boxes' LIMIT 1;

INSERT INTO public.item_pledges (wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit, donor_user_id, donor_name, quantity_pledged, quantity_received, status, pledge_code, received_at)
SELECT id, ngo_slug, 'Taman Wira Elderly Sanctuary', item_name, category, unit, NULL, 'Subang Jaya Lions', 20, 20, 'received', 'HUL-61E93F', now() - interval '5 days'
FROM public.ngo_wishlist_items WHERE ngo_slug = 'taman-wira-elderly-sanctuary' AND item_name = 'Adult Diapers' LIMIT 1;

INSERT INTO public.item_pledges (wishlist_item_id, ngo_slug, ngo_name, item_name, category, unit, donor_user_id, donor_name, quantity_pledged, quantity_received, status, pledge_code, received_at)
SELECT id, ngo_slug, 'Rumah Seri Kasih Subang', item_name, category, unit, NULL, 'Daniel Tan (Pending Drop-Off)', 10, 0, 'pledged', 'HUL-49K72P', NULL
FROM public.ngo_wishlist_items WHERE ngo_slug = 'rumah-seri-kasih-ss14' AND item_name = 'Exercise Books (Single-Line)' LIMIT 1;
