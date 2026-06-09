
revoke execute on function public.analytics_customer_ltv() from anon, public;
revoke execute on function public.analytics_cohort_retention() from anon, public;
revoke execute on function public.analytics_hour_heatmap(date, date) from anon, public;
revoke execute on function public.analytics_attendance_forecast() from anon, public;
revoke execute on function public.analytics_super_admin_overview(date, date) from anon, public;
grant execute on function public.analytics_customer_ltv() to authenticated;
grant execute on function public.analytics_cohort_retention() to authenticated;
grant execute on function public.analytics_hour_heatmap(date, date) to authenticated;
grant execute on function public.analytics_attendance_forecast() to authenticated;
grant execute on function public.analytics_super_admin_overview(date, date) to authenticated;
