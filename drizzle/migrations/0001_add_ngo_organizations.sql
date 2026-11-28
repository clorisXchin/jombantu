CREATE TABLE public.ngo_organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL UNIQUE,
  ngo_slug text NOT NULL UNIQUE,
  ngo_name text NOT NULL,
  category text NOT NULL DEFAULT 'Community Welfare',
  clbg_registration_id text NOT NULL,
  pic_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  description text NOT NULL,
  official_url text NOT NULL DEFAULT '',
  verification_status text NOT NULL DEFAULT 'registered',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ngo_organizations_owner_idx ON public.ngo_organizations (owner_user_id);

GRANT SELECT, INSERT, UPDATE ON public.ngo_organizations TO authenticated;
GRANT ALL ON public.ngo_organizations TO service_role;

ALTER TABLE public.ngo_organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "NGO owners can view own organization"
  ON public.ngo_organizations FOR SELECT TO authenticated
  USING (
    (select auth.uid()) = owner_user_id
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

CREATE POLICY "NGO owners can insert own organization"
  ON public.ngo_organizations FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = owner_user_id);

CREATE POLICY "NGO owners can update own organization"
  ON public.ngo_organizations FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_user_id)
  WITH CHECK ((select auth.uid()) = owner_user_id);
