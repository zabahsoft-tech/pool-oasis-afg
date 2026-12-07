revoke execute on function public.assign_default_username() from public, anon, authenticated;
revoke execute on function public.enforce_site_page_limit() from public, anon, authenticated;
revoke execute on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;