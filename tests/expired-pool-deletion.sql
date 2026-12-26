-- Run through the database SQL tool. Every destructive probe is rolled back
-- inside a subtransaction; no Auth API calls are made.
DO $$
DECLARE
  actor uuid;
  pool public.tenants%rowtype;
  result jsonb;
  roles_before bigint;
BEGIN
  SELECT user_id INTO STRICT actor FROM public.user_roles
    WHERE role = 'super_admin' LIMIT 1;
  SELECT * INTO STRICT pool FROM public.tenants
    WHERE EXISTS (SELECT 1 FROM public.user_roles WHERE tenant_id = tenants.id AND role = 'tenant_admin')
    ORDER BY created_at LIMIT 1;
  SELECT count(*) INTO roles_before FROM public.user_roles WHERE tenant_id = pool.id;

  -- Ordinary deletes must still encounter expiry or last-owner protection.
  -- During confirmed tenant deletion the parent disappears before FK cascades;
  -- subscription lookup must not block those cascades or the audit insert.
  PERFORM set_config('app.super_admin_actor', '', true);
  PERFORM set_config('app.super_admin_tenant', '', true);
  BEGIN
    DELETE FROM public.user_roles WHERE tenant_id = pool.id;
    RAISE EXCEPTION 'ordinary_delete_was_allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT IN ('plan_expired_read_only', 'last_active_tenant_admin') THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.super_admin_delete_tenant(actor, pool.id, pool.name || ' wrong', 'Regression test');
    RAISE EXCEPTION 'bad_confirmation_was_allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'confirmation_mismatch' THEN RAISE; END IF;
  END;

  BEGIN
    result := public.super_admin_delete_tenant(actor, pool.id, pool.name, 'Regression test');
    IF result->>'ok' <> 'true' OR EXISTS(SELECT 1 FROM public.tenants WHERE id = pool.id) THEN
      RAISE EXCEPTION 'confirmed_delete_failed';
    END IF;
    IF NOT EXISTS(SELECT 1 FROM public.super_admin_actions
      WHERE tenant_id = pool.id AND action = 'delete_pool' AND reason = 'Regression test') THEN
      RAISE EXCEPTION 'deletion_audit_missing';
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'rollback successful probe';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;
  -- Every pool, including POS-disabled ones whose stock is zeroed with UPDATEs
  -- during cleanup, must be deletable and resettable by a confirmed super admin.
  FOR pool IN SELECT * FROM public.tenants LOOP
    BEGIN
      PERFORM public.super_admin_delete_tenant(actor, pool.id, pool.name, 'Regression test');
      RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'rollback';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
    END;
    BEGIN
      PERFORM public.super_admin_reset_tenant(actor, pool.id, pool.name, 'Regression test');
      RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'rollback';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
    END;
  END LOOP;
  SELECT * INTO STRICT pool FROM public.tenants
    WHERE EXISTS (SELECT 1 FROM public.user_roles WHERE tenant_id = tenants.id AND role = 'tenant_admin')
    ORDER BY created_at LIMIT 1;
  IF NOT EXISTS(SELECT 1 FROM public.tenants WHERE id = pool.id)
    OR roles_before <> (SELECT count(*) FROM public.user_roles WHERE tenant_id = pool.id) THEN
    RAISE EXCEPTION 'probe_did_not_restore_pool';
  END IF;
END $$;