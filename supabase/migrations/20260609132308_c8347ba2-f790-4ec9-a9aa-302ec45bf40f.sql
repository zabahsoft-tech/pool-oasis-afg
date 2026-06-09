
CREATE OR REPLACE FUNCTION public.platform_health_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  max_conn int;
  conn_total int;
  conn_active int;
  conn_idle int;
  conn_idle_tx int;
  conn_waiting int;
  long_count int;
  long_top jsonb;
  blocking_count int;
  db_size_bytes bigint;
  wal_size_bytes bigint;
  cache_hit numeric;
  deadlocks bigint;
  rollbacks bigint;
  xact_commit bigint;
  tup_returned bigint;
  uptime_seconds bigint;
  auth_users_count bigint;
  storage_objects_count bigint;
  storage_buckets_count bigint;
  latest_migration jsonb;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT setting::int INTO max_conn FROM pg_settings WHERE name = 'max_connections';

  SELECT
    count(*),
    count(*) FILTER (WHERE state = 'active'),
    count(*) FILTER (WHERE state = 'idle'),
    count(*) FILTER (WHERE state = 'idle in transaction'),
    count(*) FILTER (WHERE wait_event IS NOT NULL)
  INTO conn_total, conn_active, conn_idle, conn_idle_tx, conn_waiting
  FROM pg_stat_activity;

  SELECT count(*) INTO long_count
  FROM pg_stat_activity
  WHERE state = 'active'
    AND query_start IS NOT NULL
    AND now() - query_start > interval '30 seconds'
    AND pid <> pg_backend_pid();

  SELECT coalesce(jsonb_agg(t ORDER BY t->>'duration_seconds' DESC), '[]'::jsonb)
  INTO long_top
  FROM (
    SELECT jsonb_build_object(
      'pid', pid,
      'duration_seconds', extract(epoch FROM (now() - query_start))::int,
      'state', state,
      'wait_event', wait_event,
      'query', left(regexp_replace(coalesce(query,''), '''[^'']*''', '''***''', 'g'), 160)
    ) AS t
    FROM pg_stat_activity
    WHERE state = 'active'
      AND query_start IS NOT NULL
      AND now() - query_start > interval '30 seconds'
      AND pid <> pg_backend_pid()
    ORDER BY query_start ASC
    LIMIT 3
  ) s;

  SELECT count(DISTINCT bl.pid) INTO blocking_count
  FROM pg_locks bl
  JOIN pg_locks kl ON bl.locktype = kl.locktype
    AND bl.database IS NOT DISTINCT FROM kl.database
    AND bl.relation IS NOT DISTINCT FROM kl.relation
    AND bl.pid <> kl.pid
  WHERE NOT bl.granted AND kl.granted;

  SELECT pg_database_size(current_database()) INTO db_size_bytes;

  BEGIN
    SELECT coalesce(sum(size), 0)::bigint INTO wal_size_bytes FROM pg_ls_waldir();
  EXCEPTION WHEN OTHERS THEN
    wal_size_bytes := NULL;
  END;

  SELECT
    CASE WHEN (blks_hit + blks_read) > 0
      THEN round((blks_hit::numeric / (blks_hit + blks_read)) * 100, 2)
      ELSE NULL END,
    deadlocks, xact_rollback, xact_commit, tup_returned,
    extract(epoch FROM (now() - stats_reset))::bigint
  INTO cache_hit, deadlocks, rollbacks, xact_commit, tup_returned, uptime_seconds
  FROM pg_stat_database
  WHERE datname = current_database();

  BEGIN
    SELECT count(*) INTO auth_users_count FROM auth.users;
  EXCEPTION WHEN OTHERS THEN auth_users_count := NULL; END;

  BEGIN
    SELECT count(*) INTO storage_objects_count FROM storage.objects;
    SELECT count(*) INTO storage_buckets_count FROM storage.buckets;
  EXCEPTION WHEN OTHERS THEN
    storage_objects_count := NULL;
    storage_buckets_count := NULL;
  END;

  BEGIN
    SELECT jsonb_build_object('version', version, 'name', name, 'inserted_at', inserted_at)
    INTO latest_migration
    FROM supabase_migrations.schema_migrations
    ORDER BY version DESC
    LIMIT 1;
  EXCEPTION WHEN OTHERS THEN latest_migration := NULL; END;

  result := jsonb_build_object(
    'checked_at', now(),
    'database', jsonb_build_object(
      'max_connections', max_conn,
      'connections_total', conn_total,
      'connections_active', conn_active,
      'connections_idle', conn_idle,
      'connections_idle_in_tx', conn_idle_tx,
      'connections_waiting', conn_waiting,
      'long_running_count', long_count,
      'long_running_top', long_top,
      'blocking_locks', blocking_count,
      'db_size_bytes', db_size_bytes,
      'wal_size_bytes', wal_size_bytes,
      'cache_hit_ratio', cache_hit,
      'deadlocks', deadlocks,
      'rolled_back_tx', rollbacks,
      'committed_tx', xact_commit,
      'tuples_returned', tup_returned,
      'uptime_seconds', uptime_seconds
    ),
    'auth', jsonb_build_object('users', auth_users_count),
    'storage', jsonb_build_object(
      'objects', storage_objects_count,
      'buckets', storage_buckets_count
    ),
    'platform', jsonb_build_object(
      'tenants_total', (SELECT count(*) FROM public.tenants),
      'tenants_active', (SELECT count(*) FROM public.tenants WHERE status = 'active'),
      'tenants_suspended', (SELECT count(*) FROM public.tenants WHERE status = 'suspended'),
      'tenants_pending', (SELECT count(*) FROM public.tenants WHERE status = 'pending'),
      'customers_total', (SELECT count(*) FROM public.customers),
      'visits_24h', (SELECT count(*) FROM public.visits WHERE entry_time >= now() - interval '24 hours'),
      'sales_24h', (SELECT count(*) FROM public.sales WHERE status = 'completed' AND created_at >= now() - interval '24 hours'),
      'revenue_24h', (SELECT coalesce(sum(total),0)::bigint FROM public.sales WHERE status = 'completed' AND created_at >= now() - interval '24 hours'),
      'open_shifts', (SELECT count(*) FROM public.cashbox_sessions WHERE status = 'open')
    ),
    'latest_migration', latest_migration
  );

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.platform_health_snapshot() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_health_snapshot() TO authenticated;
