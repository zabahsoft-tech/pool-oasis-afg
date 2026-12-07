create policy "site media read" on storage.objects for select to authenticated
  using (bucket_id='tenant-site-media' and ((storage.foldername(name))[1] = public.current_tenant_id()::text or public.is_super_admin()));
create policy "site media insert" on storage.objects for insert to authenticated
  with check (bucket_id='tenant-site-media' and (((storage.foldername(name))[1] = public.current_tenant_id()::text and public.has_tenant_role('tenant_admin')) or public.is_super_admin()));
create policy "site media update" on storage.objects for update to authenticated
  using (bucket_id='tenant-site-media' and (((storage.foldername(name))[1] = public.current_tenant_id()::text and public.has_tenant_role('tenant_admin')) or public.is_super_admin()));
create policy "site media delete" on storage.objects for delete to authenticated
  using (bucket_id='tenant-site-media' and (((storage.foldername(name))[1] = public.current_tenant_id()::text and public.has_tenant_role('tenant_admin')) or public.is_super_admin()));
-- public reads go through the public-site edge function (service role)
revoke execute on function public.get_public_site(text,text) from public, anon, authenticated;
grant execute on function public.get_public_site(text,text) to service_role;