
CREATE OR REPLACE FUNCTION public.platform_health_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  v_max_conn int;
  v_conn_total int;
  v_conn_active int;
  v_conn_idle int;
  v_conn_idle_tx int;
  v_conn_waiting int;
  v_long_count int;
  v_long_top jsonb;
  v_blocking int;
  v_db_size bigint;
  v_wal_size bigint;
  v_cache_hit numeric;
  v_deadlocks bigint;
  v_rollbacks bigint;
  v_commits bigint;
  v_tuples bigint;
  v_uptime bigint;
  v_auth_users bigint;
  v_objects bigint;
  v_buckets bigint;
  v_latest_migration jsonb;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT setting::int INTO v_max_conn FROM pg_settings WHERE name = 'max_connections';

  SELECT
    count(*),
    count(*) FILTER (WHERE state = 'active'),
    count(*) FILTER (WHERE state = 'idle'),
    count(*) FILTER (WHERE state = 'idle in transaction'),
    count(*) FILTER (WHERE wait_event IS NOT NULL)
  INTO v_conn_total, v_conn_active, v_conn_idle, v_conn_idle_tx, v_conn_waiting
  FROM pg_stat_activity;

  SELECT count(*) INTO v_long_count
  FROM pg_stat_activity
  WHERE state = 'active'
    AND query_start IS NOT NULL
    AND now() - query_start > interval '30 seconds'
    AND pid <> pg_backend_pid();

  SELECT coalesce(jsonb_agg(t ORDER BY t->>'duration_seconds' DESC), '[]'::jsonb)
  INTO v_long_top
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

  SELECT count(DISTINCT bl.pid) INTO v_blocking
  FROM pg_locks bl
  JOIN pg_locks kl ON bl.locktype = kl.locktype
    AND bl.database IS NOT DISTINCT FROM kl.database
    AND bl.relation IS NOT DISTINCT FROM kl.relation
    AND bl.pid <> kl.pid
  WHERE NOT bl.granted AND kl.granted;

  SELECT pg_database_size(current_database()) INTO v_db_size;

  BEGIN
    SELECT coalesce(sum(size), 0)::bigint INTO v_wal_size FROM pg_ls_waldir();
  EXCEPTION WHEN OTHERS THEN
    v_wal_size := NULL;
  END;

  SELECT
    CASE WHEN (d.blks_hit + d.blks_read) > 0
      THEN round((d.blks_hit::numeric / (d.blks_hit + d.blks_read)) * 100, 2)
      ELSE NULL END,
    d.deadlocks, d.xact_rollback, d.xact_commit, d.tup_returned,
    extract(epoch FROM (now() - d.stats_reset))::bigint
  INTO v_cache_hit, v_deadlocks, v_rollbacks, v_commits, v_tuples, v_uptime
  FROM pg_stat_database d
  WHERE d.datname = current_database();

  BEGIN
    SELECT count(*) INTO v_auth_users FROM auth.users;
  EXCEPTION WHEN OTHERS THEN v_auth_users := NULL; END;

  BEGIN
    SELECT count(*) INTO v_objects FROM storage.objects;
    SELECT count(*) INTO v_buckets FROM storage.buckets;
  EXCEPTION WHEN OTHERS THEN
    v_objects := NULL;
    v_buckets := NULL;
  END;

  BEGIN
    SELECT jsonb_build_object('version', version, 'name', name, 'inserted_at', inserted_at)
    INTO v_latest_migration
    FROM supabase_migrations.schema_migrations
    ORDER BY version DESC
    LIMIT 1;
  EXCEPTION WHEN OTHERS THEN v_latest_migration := NULL; END;

  result := jsonb_build_object(
    'checked_at', now(),
    'database', jsonb_build_object(
      'max_connections', v_max_conn,
      'connections_total', v_conn_total,
      'connections_active', v_conn_active,
      'connections_idle', v_conn_idle,
      'connections_idle_in_tx', v_conn_idle_tx,
      'connections_waiting', v_conn_waiting,
      'long_running_count', v_long_count,
      'long_running_top', v_long_top,
      'blocking_locks', v_blocking,
      'db_size_bytes', v_db_size,
      'wal_size_bytes', v_wal_size,
      'cache_hit_ratio', v_cache_hit,
      'deadlocks', v_deadlocks,
      'rolled_back_tx', v_rollbacks,
      'committed_tx', v_commits,
      'tuples_returned', v_tuples,
      'uptime_seconds', v_uptime
    ),
    'auth', jsonb_build_object('users', v_auth_users),
    'storage', jsonb_build_object('objects', v_objects, 'buckets', v_buckets),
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
    'latest_migration', v_latest_migration
  );

  RETURN result;
END;
$$;
