CREATE TABLE public.tenant_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  requested_tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  requested_name text,
  note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined','cancelled')),
  decline_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.tenant_join_requests TO authenticated;
GRANT ALL ON public.tenant_join_requests TO service_role;
ALTER TABLE public.tenant_join_requests ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX tenant_join_requests_one_pending ON public.tenant_join_requests(user_id) WHERE status = 'pending';
CREATE INDEX tenant_join_requests_tenant_idx ON public.tenant_join_requests(requested_tenant_id);

CREATE POLICY "Own or super admin can read join requests" ON public.tenant_join_requests
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.is_super_admin()));
CREATE POLICY "Users create own join request" ON public.tenant_join_requests
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND status = 'pending');
CREATE POLICY "Users cancel own pending request" ON public.tenant_join_requests
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid()) AND status = 'pending')
  WITH CHECK (user_id = (select auth.uid()) AND status = 'cancelled');

CREATE TRIGGER tenant_join_requests_updated_at BEFORE UPDATE ON public.tenant_join_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Owner info for the super admin list
CREATE OR REPLACE FUNCTION public.list_join_requests()
RETURNS TABLE(id uuid, user_id uuid, email text, full_name text, requested_tenant_id uuid, requested_tenant_name text, requested_name text, note text, status text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.id, r.user_id, u.email::text, p.full_name, r.requested_tenant_id, t.name, r.requested_name, r.note, r.status, r.created_at
  FROM public.tenant_join_requests r
  JOIN auth.users u ON u.id = r.user_id
  LEFT JOIN public.profiles p ON p.id = r.user_id
  LEFT JOIN public.tenants t ON t.id = r.requested_tenant_id
  WHERE public.is_super_admin() AND r.status = 'pending'
  ORDER BY r.created_at DESC
$$;

CREATE OR REPLACE FUNCTION public.search_active_pools(_q text)
RETURNS TABLE(id uuid, name text, city text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id, t.name, t.city FROM public.tenants t
  WHERE t.status = 'active' AND length(coalesce(_q,'')) >= 2 AND t.name ILIKE '%' || _q || '%'
  ORDER BY t.name LIMIT 10
$$;

CREATE OR REPLACE FUNCTION public.create_own_tenant(_name text, _city text, _phone text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); tid uuid; em text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = uid) THEN
    RAISE EXCEPTION 'You already belong to a pool';
  END IF;
  IF coalesce(trim(_name),'') = '' THEN RAISE EXCEPTION 'Pool name is required'; END IF;
  SELECT email INTO em FROM auth.users WHERE id = uid;
  INSERT INTO public.tenants(name, city, phone, email, created_by, status)
  VALUES (trim(_name), nullif(trim(_city),''), nullif(trim(_phone),''), em, uid, 'active')
  RETURNING id INTO tid;
  INSERT INTO public.user_roles(user_id, tenant_id, role) VALUES (uid, tid, 'tenant_admin');
  UPDATE public.profiles SET tenant_id = tid WHERE id = uid;
  UPDATE public.tenant_join_requests SET status = 'cancelled' WHERE user_id = uid AND status = 'pending';
  RETURN tid;
END $$;

CREATE OR REPLACE FUNCTION public.approve_join_request(_id uuid, _tenant_id uuid, _role public.app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.tenant_join_requests%rowtype;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _role NOT IN ('tenant_admin','receptionist','shopkeeper') THEN RAISE EXCEPTION 'Invalid role'; END IF;
  SELECT * INTO r FROM public.tenant_join_requests WHERE id = _id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  INSERT INTO public.user_roles(user_id, tenant_id, role) VALUES (r.user_id, _tenant_id, _role)
  ON CONFLICT DO NOTHING;
  UPDATE public.profiles SET tenant_id = _tenant_id WHERE id = r.user_id;
  UPDATE public.tenant_join_requests SET status='approved', requested_tenant_id=_tenant_id,
    reviewed_by=auth.uid(), reviewed_at=now() WHERE id = _id;
END $$;

CREATE OR REPLACE FUNCTION public.decline_join_request(_id uuid, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.tenant_join_requests SET status='declined', decline_reason=nullif(trim(_reason),''),
    reviewed_by=auth.uid(), reviewed_at=now() WHERE id = _id AND status = 'pending';
END $$;

REVOKE EXECUTE ON FUNCTION public.list_join_requests(), public.search_active_pools(text),
  public.create_own_tenant(text,text,text), public.approve_join_request(uuid,uuid,public.app_role),
  public.decline_join_request(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_join_requests(), public.search_active_pools(text),
  public.create_own_tenant(text,text,text), public.approve_join_request(uuid,uuid,public.app_role),
  public.decline_join_request(uuid,text) TO authenticated, service_role;