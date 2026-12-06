DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.create_pos_sale(uuid,public.payment_method,integer,jsonb,uuid[],uuid)'::regprocedure) INTO definition;
 definition := replace(definition, 'tenant_id uuid :=', 'checkout_tenant_id uuid :=');
 definition := replace(definition, 'IF tenant_id IS NULL', 'IF checkout_tenant_id IS NULL');
 definition := replace(definition, 'can_manage_accounting(tenant_id)', 'can_manage_accounting(checkout_tenant_id)');
 definition := replace(definition, 'c.tenant_id = tenant_id', 'c.tenant_id = checkout_tenant_id');
 definition := replace(definition, 'AND tenant_id = tenant_id', 'AND tenant_id = checkout_tenant_id');
 definition := replace(definition, 'WHERE tenant_id = tenant_id', 'WHERE tenant_id = checkout_tenant_id');
 definition := replace(definition, 'tenant_id, _customer_id, shift_row.id', 'checkout_tenant_id, _customer_id, shift_row.id');
 definition := replace(definition, 'new_sale.id, tenant_id, item_kind', 'new_sale.id, checkout_tenant_id, item_kind');
 EXECUTE definition;
END $$;