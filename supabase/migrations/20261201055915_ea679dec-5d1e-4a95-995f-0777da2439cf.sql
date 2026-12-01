ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS onboarding_step smallint NOT NULL DEFAULT 0;

-- Existing pools are already set up; skip the wizard for them.
UPDATE public.tenants SET onboarding_completed_at = now() WHERE onboarding_completed_at IS NULL;

CREATE OR REPLACE FUNCTION public.email_verified_or_in_grace()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN true
    ELSE EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid()
        AND (u.email_confirmed_at IS NOT NULL
             OR u.created_at > now() - interval '3 days'
             OR public.is_super_admin())
    )
  END
$$;
REVOKE EXECUTE ON FUNCTION public.email_verified_or_in_grace() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.email_verified_or_in_grace() TO authenticated, service_role;

CREATE POLICY "Email verified or in grace (sales)" ON public.sales AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.email_verified_or_in_grace());
CREATE POLICY "Email verified or in grace (visits)" ON public.visits AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.email_verified_or_in_grace());
CREATE POLICY "Email verified or in grace (customers)" ON public.customers AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.email_verified_or_in_grace());
CREATE POLICY "Email verified or in grace (memberships)" ON public.memberships AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.email_verified_or_in_grace());
CREATE POLICY "Email verified or in grace (packages)" ON public.packages AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.email_verified_or_in_grace());