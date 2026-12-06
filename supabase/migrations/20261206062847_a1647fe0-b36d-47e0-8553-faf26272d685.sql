DROP POLICY "customers_delete" ON public.customers;
CREATE POLICY "customers_delete" ON public.customers
FOR DELETE TO authenticated
USING (
  (select current_setting('app.customer_delete', true)) = 'on'
  AND (
    public.is_super_admin()
    OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  )
);

DROP POLICY "locker_rentals_customer_delete" ON public.locker_rentals;
CREATE POLICY "locker_rentals_customer_delete" ON public.locker_rentals
FOR DELETE TO authenticated
USING (
  (select current_setting('app.customer_delete', true)) = 'on'
  AND (
    public.is_super_admin()
    OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  )
);