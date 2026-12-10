do $$
declare actor uuid; operator uuid; tid uuid; customer uuid; key uuid; session uuid; product uuid; sale uuid; marker text;
begin
  select user_id into actor from public.user_roles where role = 'super_admin' limit 1;
  select p.id into operator
  from public.profiles p
  where not exists(select 1 from public.cashbox_sessions s where s.operator_id = p.id and s.status = 'open')
  limit 1;
  if actor is null or operator is null then
    raise notice 'Extended pool-maintenance test skipped: no eligible actor/operator';
    return;
  end if;
  marker := '__maintenance_extended_' || gen_random_uuid()::text;
  insert into public.tenants(name,status,created_by) values(marker,'active',actor) returning id into tid;
  insert into public.customers(tenant_id,member_code,full_name) values(tid,'TEST-1','Temporary test customer') returning id into customer;
  insert into public.pool_keys(tenant_id,key_code) values(tid,'TEST-KEY') returning id into key;
  insert into public.products(tenant_id,name,category,price,stock_qty) values(tid,'Temporary test product','other',100,5) returning id into product;
  insert into public.visits(tenant_id,customer_id,key_id,operator_id) values(tid,customer,key,operator);
  insert into public.cashbox_sessions(tenant_id,operator_id,opening_float) values(tid,operator,0) returning id into session;
  insert into public.sales(tenant_id,customer_id,cashbox_session_id,operator_id,subtotal,total,payment_method,status)
  values(tid,customer,session,operator,100,100,'cash','completed') returning id into sale;
  insert into public.sale_items(tenant_id,sale_id,kind,product_id,qty,unit_price,line_total)
  values(tid,sale,'product',product,1,100,100);
  if not exists(select 1 from public.money_movements where tenant_id = tid and ref_id = sale and kind = 'sale_in') then
    raise exception 'extended test setup failed: sale cash movement missing';
  end if;
  perform public.super_admin_reset_tenant(actor,tid,marker,'Temporary extended migration test');
  if exists(select 1 from public.visits where tenant_id = tid) then raise exception 'extended reset failed: visit remains'; end if;
  if exists(select 1 from public.sales where tenant_id = tid) then raise exception 'extended reset failed: sale remains'; end if;
  if exists(select 1 from public.cashbox_sessions where tenant_id = tid) then raise exception 'extended reset failed: shift remains'; end if;
  if exists(select 1 from public.money_movements where tenant_id = tid) then raise exception 'extended reset failed: cash movement remains'; end if;
  if not exists(select 1 from public.pool_keys where tenant_id = tid) then raise exception 'extended reset failed: key catalog was removed'; end if;
  perform public.super_admin_delete_tenant(actor,tid,marker,'Temporary extended migration test');
  if exists(select 1 from public.tenants where id = tid) then raise exception 'extended delete failed: pool remains'; end if;
  if exists(select 1 from public.money_accounts where tenant_id = tid) then raise exception 'extended delete failed: cash account remains'; end if;
  delete from public.super_admin_actions where tenant_id = tid;
end $$;