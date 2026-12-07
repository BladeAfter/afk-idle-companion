CREATE TABLE public.client_perf_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quality text NOT NULL CHECK (quality IN ('low', 'medium', 'high', 'ultra')),
  data_saver boolean NOT NULL DEFAULT false,
  auto_optimize boolean NOT NULL DEFAULT true,
  load_ms integer NOT NULL CHECK (load_ms >= 0 AND load_ms <= 600000),
  avg_fps integer NOT NULL CHECK (avg_fps >= 0 AND avg_fps <= 240),
  transfer_kb integer NOT NULL DEFAULT 0 CHECK (transfer_kb >= 0 AND transfer_kb <= 500000),
  load_failures integer NOT NULL DEFAULT 0 CHECK (load_failures >= 0 AND load_failures <= 1000),
  connection_errors integer NOT NULL DEFAULT 0 CHECK (connection_errors >= 0 AND connection_errors <= 1000),
  reconnects integer NOT NULL DEFAULT 0 CHECK (reconnects >= 0 AND reconnects <= 1000),
  heaviest_screen text NOT NULL DEFAULT '/' CHECK (char_length(heaviest_screen) <= 64),
  screen_render_ms integer NOT NULL DEFAULT 0 CHECK (screen_render_ms >= 0 AND screen_render_ms <= 120000),
  heaviest_asset text NOT NULL DEFAULT '' CHECK (char_length(heaviest_asset) <= 120),
  heaviest_asset_kb integer NOT NULL DEFAULT 0 CHECK (heaviest_asset_kb >= 0 AND heaviest_asset_kb <= 100000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_client_perf_metrics_created ON public.client_perf_metrics (created_at DESC);

GRANT ALL ON public.client_perf_metrics TO service_role;
ALTER TABLE public.client_perf_metrics ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.get_perf_telemetry_summary(p_days integer DEFAULT 7)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_days integer := GREATEST(1, LEAST(90, COALESCE(p_days, 7)));
  v_since timestamptz := now() - make_interval(days => v_days);
  v_samples integer;
  v_avg_load_ms integer;
  v_avg_fps integer;
  v_avg_transfer_kb integer;
  v_load_failures bigint;
  v_conn_errors bigint;
  v_reconnects bigint;
  v_quality jsonb;
  v_top_screens jsonb;
  v_top_assets jsonb;
BEGIN
  SELECT
    count(*)::integer,
    COALESCE(round(avg(load_ms))::integer, 0),
    COALESCE(round(avg(avg_fps))::integer, 0),
    COALESCE(round(avg(transfer_kb))::integer, 0),
    COALESCE(sum(load_failures), 0),
    COALESCE(sum(connection_errors), 0),
    COALESCE(sum(reconnects), 0)
  INTO v_samples, v_avg_load_ms, v_avg_fps, v_avg_transfer_kb, v_load_failures, v_conn_errors, v_reconnects
  FROM public.client_perf_metrics
  WHERE created_at >= v_since;

  SELECT COALESCE(jsonb_object_agg(quality, cnt), '{}'::jsonb)
  INTO v_quality
  FROM (
    SELECT quality, count(*)::integer AS cnt
    FROM public.client_perf_metrics
    WHERE created_at >= v_since
    GROUP BY quality
  ) q;

  SELECT COALESCE(jsonb_agg(row_to_json(s)), '[]'::jsonb)
  INTO v_top_screens
  FROM (
    SELECT heaviest_screen AS screen, round(avg(screen_render_ms))::integer AS avg_ms, count(*)::integer AS samples
    FROM public.client_perf_metrics
    WHERE created_at >= v_since AND heaviest_screen <> ''
    GROUP BY heaviest_screen
    ORDER BY avg(screen_render_ms) DESC
    LIMIT 5
  ) s;

  SELECT COALESCE(jsonb_agg(row_to_json(a)), '[]'::jsonb)
  INTO v_top_assets
  FROM (
    SELECT heaviest_asset AS asset, max(heaviest_asset_kb)::integer AS max_kb, count(*)::integer AS samples
    FROM public.client_perf_metrics
    WHERE created_at >= v_since AND heaviest_asset <> ''
    GROUP BY heaviest_asset
    ORDER BY max(heaviest_asset_kb) DESC
    LIMIT 5
  ) a;

  RETURN jsonb_build_object(
    'days', v_days,
    'samples', v_samples,
    'avgLoadMs', v_avg_load_ms,
    'avgFps', v_avg_fps,
    'avgTransferKb', v_avg_transfer_kb,
    'loadFailures', v_load_failures,
    'connectionErrors', v_conn_errors,
    'reconnects', v_reconnects,
    'qualityCounts', v_quality,
    'topScreens', v_top_screens,
    'topAssets', v_top_assets
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_perf_telemetry_summary(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_perf_telemetry_summary(integer) TO service_role;