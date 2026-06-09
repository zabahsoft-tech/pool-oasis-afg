
-- 1) Customer LTV
create or replace function public.analytics_customer_ltv()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t uuid := public.current_tenant_id();
  result jsonb;
begin
  if t is null then raise exception 'no_tenant'; end if;
  with ltv as (
    select s.customer_id, c.full_name, sum(s.total)::int as total_spend, count(*)::int as orders
      from public.sales s
      join public.customers c on c.id = s.customer_id
     where s.tenant_id = t and s.status = 'completed' and s.customer_id is not null
     group by s.customer_id, c.full_name
  ),
  stats as (
    select coalesce(avg(total_spend),0)::int as avg_ltv,
           coalesce(percentile_cont(0.5) within group (order by total_spend),0)::int as median_ltv,
           count(*)::int as customer_count,
           coalesce(sum(total_spend),0)::int as total_revenue
      from ltv
  ),
  top as (
    select jsonb_agg(jsonb_build_object(
      'customer_id', customer_id, 'name', full_name, 'total_spend', total_spend, 'orders', orders
    ) order by total_spend desc) as rows
    from (select * from ltv order by total_spend desc limit 10) x
  )
  select jsonb_build_object(
    'avg_ltv', stats.avg_ltv,
    'median_ltv', stats.median_ltv,
    'customer_count', stats.customer_count,
    'total_revenue', stats.total_revenue,
    'top', coalesce(top.rows, '[]'::jsonb)
  ) into result from stats, top;
  return result;
end; $$;

-- 2) Cohort retention (monthly, last 6 cohorts)
create or replace function public.analytics_cohort_retention()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t uuid := public.current_tenant_id();
  result jsonb;
begin
  if t is null then raise exception 'no_tenant'; end if;
  with cohorts as (
    select id as customer_id,
           date_trunc('month', created_at)::date as cohort_month
      from public.customers
     where tenant_id = t
       and created_at >= (date_trunc('month', now()) - interval '5 months')
  ),
  acts as (
    select v.customer_id, date_trunc('month', v.entry_time)::date as visit_month
      from public.visits v
     where v.tenant_id = t
       and v.entry_time >= (date_trunc('month', now()) - interval '5 months')
  ),
  joined as (
    select c.cohort_month,
           ((extract(year from a.visit_month)*12 + extract(month from a.visit_month))
            - (extract(year from c.cohort_month)*12 + extract(month from c.cohort_month)))::int as month_offset,
           c.customer_id
      from cohorts c
      join acts a on a.customer_id = c.customer_id
  ),
  sizes as (
    select cohort_month, count(distinct customer_id)::int as size
      from cohorts group by cohort_month
  ),
  matrix as (
    select j.cohort_month, j.month_offset, count(distinct j.customer_id)::int as retained
      from joined j
     where j.month_offset between 0 and 5
     group by j.cohort_month, j.month_offset
  )
  select jsonb_build_object(
    'cohorts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'cohort', to_char(s.cohort_month,'YYYY-MM'),
        'size', s.size,
        'retention', coalesce((
          select jsonb_object_agg(m.month_offset::text, m.retained)
            from matrix m where m.cohort_month = s.cohort_month
        ),'{}'::jsonb)
      ) order by s.cohort_month)
      from sizes s
    ),'[]'::jsonb)
  ) into result;
  return result;
end; $$;

-- 3) Hour heatmap
create or replace function public.analytics_hour_heatmap(_start date, _end date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t uuid := public.current_tenant_id();
  result jsonb;
begin
  if t is null then raise exception 'no_tenant'; end if;
  with cells as (
    select extract(dow from entry_time)::int as dow,
           extract(hour from entry_time)::int as hour,
           count(*)::int as visits
      from public.visits
     where tenant_id = t
       and entry_time >= _start
       and entry_time < (_end + 1)
     group by dow, hour
  )
  select jsonb_agg(jsonb_build_object('dow', dow, 'hour', hour, 'visits', visits))
    into result from cells;
  return coalesce(result, '[]'::jsonb);
end; $$;

-- 4) Attendance forecast: next 14 days, avg of same weekday over last 4 weeks
create or replace function public.analytics_attendance_forecast()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t uuid := public.current_tenant_id();
  result jsonb;
begin
  if t is null then raise exception 'no_tenant'; end if;
  with hist as (
    select entry_time::date as d, extract(dow from entry_time)::int as dow, count(*)::int as visits
      from public.visits
     where tenant_id = t
       and entry_time >= now() - interval '28 days'
       and entry_time < now()
     group by entry_time::date, extract(dow from entry_time)
  ),
  by_dow as (
    select dow, avg(visits)::numeric(10,2) as avg_visits
      from hist group by dow
  ),
  future as (
    select generate_series(current_date, current_date + 13, interval '1 day')::date as d
  ),
  forecast as (
    select f.d,
           extract(dow from f.d)::int as dow,
           coalesce(b.avg_visits, 0) as predicted
      from future f left join by_dow b on b.dow = extract(dow from f.d)::int
  ),
  history_series as (
    select d, visits from hist order by d
  )
  select jsonb_build_object(
    'forecast', coalesce((select jsonb_agg(jsonb_build_object(
        'date', to_char(d,'YYYY-MM-DD'),'dow',dow,'predicted',predicted
      ) order by d) from forecast),'[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object(
        'date', to_char(d,'YYYY-MM-DD'),'visits',visits
      ) order by d) from history_series),'[]'::jsonb)
  ) into result;
  return result;
end; $$;

-- 5) Super admin overview
create or replace function public.analytics_super_admin_overview(_start date, _end date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  with rev as (
    select tenant_id, coalesce(sum(total),0)::int as revenue, count(*)::int as sales
      from public.sales
     where status = 'completed'
       and created_at >= _start
       and created_at < (_end + 1)
     group by tenant_id
  ),
  cust as (
    select tenant_id, count(*)::int as customers
      from public.customers group by tenant_id
  ),
  vis as (
    select tenant_id, count(*)::int as visits
      from public.visits
     where entry_time >= _start
       and entry_time < (_end + 1)
     group by tenant_id
  ),
  rows as (
    select t.id, t.name, t.slug, t.status,
           coalesce(r.revenue,0) as revenue,
           coalesce(r.sales,0) as sales,
           coalesce(c.customers,0) as customers,
           coalesce(v.visits,0) as visits
      from public.tenants t
      left join rev r on r.tenant_id = t.id
      left join cust c on c.tenant_id = t.id
      left join vis v on v.tenant_id = t.id
  )
  select jsonb_agg(jsonb_build_object(
    'id', id, 'name', name, 'slug', slug, 'status', status,
    'revenue', revenue, 'sales', sales,
    'customers', customers, 'visits', visits
  ) order by revenue desc) into result from rows;
  return coalesce(result, '[]'::jsonb);
end; $$;
