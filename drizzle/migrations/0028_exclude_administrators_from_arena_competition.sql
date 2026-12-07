DO $migration$
DECLARE
  v_sql text;
  v_needle text;
BEGIN
  SELECT pg_get_functiondef('public.record_arena_battle(bigint,bigint,text,text,boolean,bigint,text)'::regprocedure) INTO v_sql;
  v_needle := E'BEGIN\n  IF p_attacker_id = p_defender_id';
  IF strpos(v_sql, v_needle) = 0 THEN RAISE EXCEPTION 'Arena battle guard anchor missing'; END IF;
  v_sql := replace(v_sql, v_needle, E'BEGIN\n  IF public.is_admin_telegram_user(p_attacker_id) OR public.is_admin_telegram_user(p_defender_id) THEN\n    RAISE EXCEPTION ''ARENA_ADMIN_EXCLUDED'';\n  END IF;\n  IF p_attacker_id = p_defender_id');
  v_needle := 'WHERE telegram_id <> p_attacker_id';
  IF strpos(v_sql, v_needle) = 0 THEN RAISE EXCEPTION 'Arena Supreme count anchor missing'; END IF;
  v_sql := replace(v_sql, v_needle, 'WHERE telegram_id <> p_attacker_id AND NOT public.is_admin_telegram_user(telegram_id)');
  EXECUTE v_sql;

  SELECT pg_get_functiondef('public.finalize_arena_season(bigint,boolean)'::regprocedure) INTO v_sql;
  v_needle := E'FROM public.arena_profiles\n    ORDER BY rating DESC';
  IF strpos(v_sql, v_needle) = 0 THEN RAISE EXCEPTION 'Arena season ranking anchor missing'; END IF;
  v_sql := replace(v_sql, v_needle, E'FROM public.arena_profiles\n    WHERE NOT public.is_admin_telegram_user(telegram_id)\n    ORDER BY rating DESC');
  EXECUTE v_sql;

  SELECT pg_get_functiondef('public.claim_arena_season_reward(bigint,uuid,text)'::regprocedure) INTO v_sql;
  v_needle := E'BEGIN\n  IF p_request_id';
  IF strpos(v_sql, v_needle) = 0 THEN RAISE EXCEPTION 'Arena reward guard anchor missing'; END IF;
  v_sql := replace(v_sql, v_needle, E'BEGIN\n  IF public.is_admin_telegram_user(p_telegram_id) THEN\n    RAISE EXCEPTION ''SEASON_REWARD_NOT_ELIGIBLE'';\n  END IF;\n  IF p_request_id');
  EXECUTE v_sql;
END;
$migration$;
REVOKE ALL ON FUNCTION public.record_arena_battle(bigint,bigint,text,text,boolean,bigint,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_arena_battle(bigint,bigint,text,text,boolean,bigint,text) TO service_role;
REVOKE ALL ON FUNCTION public.finalize_arena_season(bigint,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_arena_season(bigint,boolean) TO service_role;
REVOKE ALL ON FUNCTION public.claim_arena_season_reward(bigint,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_arena_season_reward(bigint,uuid,text) TO service_role;