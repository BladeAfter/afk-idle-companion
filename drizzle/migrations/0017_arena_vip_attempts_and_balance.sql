CREATE TABLE public.arena_daily_attempts (
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  day date NOT NULL,
  used_attempts integer NOT NULL DEFAULT 0 CHECK (used_attempts >= 0),
  extra_purchased integer NOT NULL DEFAULT 0 CHECK (extra_purchased >= 0 AND extra_purchased <= 10),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (telegram_id, day)
);
GRANT ALL ON public.arena_daily_attempts TO service_role;
ALTER TABLE public.arena_daily_attempts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.arena_attempt_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  day date NOT NULL,
  request_id text NOT NULL,
  purchase_index integer NOT NULL CHECK (purchase_index >= 1 AND purchase_index <= 10),
  diamonds_spent integer NOT NULL CHECK (diamonds_spent > 0),
  vip_level integer NOT NULL CHECK (vip_level >= 0 AND vip_level <= 15),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (telegram_id, request_id)
);
GRANT ALL ON public.arena_attempt_purchases TO service_role;
ALTER TABLE public.arena_attempt_purchases ENABLE ROW LEVEL SECURITY;
CREATE INDEX arena_attempt_purchases_day_idx ON public.arena_attempt_purchases (telegram_id, day);

CREATE OR REPLACE FUNCTION public.arena_daily_attempt_limit(p_vip integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE GREATEST(0, LEAST(15, COALESCE(p_vip, 0)))
    WHEN 0 THEN 5
    WHEN 1 THEN 6
    WHEN 2 THEN 6
    WHEN 3 THEN 7
    WHEN 4 THEN 7
    WHEN 5 THEN 8
    WHEN 6 THEN 8
    WHEN 7 THEN 9
    WHEN 8 THEN 9
    WHEN 9 THEN 10
    WHEN 10 THEN 11
    WHEN 11 THEN 12
    WHEN 12 THEN 13
    WHEN 13 THEN 14
    WHEN 14 THEN 15
    WHEN 15 THEN 20
    ELSE 5
  END;
$$;
REVOKE ALL ON FUNCTION public.arena_daily_attempt_limit(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_daily_attempt_limit(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.arena_daily_purchase_limit(p_vip integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE GREATEST(0, LEAST(15, COALESCE(p_vip, 0)))
    WHEN 0 THEN 2
    WHEN 1 THEN 2
    WHEN 2 THEN 3
    WHEN 3 THEN 3
    WHEN 4 THEN 4
    WHEN 5 THEN 4
    WHEN 6 THEN 5
    WHEN 7 THEN 5
    WHEN 8 THEN 6
    WHEN 9 THEN 6
    WHEN 10 THEN 7
    WHEN 11 THEN 7
    WHEN 12 THEN 8
    WHEN 13 THEN 8
    WHEN 14 THEN 9
    WHEN 15 THEN 10
    ELSE 2
  END;
$$;
REVOKE ALL ON FUNCTION public.arena_daily_purchase_limit(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_daily_purchase_limit(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.arena_attempt_purchase_cost(p_purchase_index integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE p_purchase_index
    WHEN 1 THEN 50
    WHEN 2 THEN 75
    WHEN 3 THEN 100
    WHEN 4 THEN 150
    WHEN 5 THEN 200
    WHEN 6 THEN 250
    WHEN 7 THEN 300
    WHEN 8 THEN 400
    WHEN 9 THEN 500
    WHEN 10 THEN 600
    ELSE NULL
  END;
$$;
REVOKE ALL ON FUNCTION public.arena_attempt_purchase_cost(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_attempt_purchase_cost(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.arena_rating_delta(
  p_attacker_rating integer,
  p_defender_rating integer,
  p_attacker_win boolean,
  p_same_opponent_today integer
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_shift integer;
  v_win_base integer;
BEGIN
  v_shift := LEAST(15, GREATEST(-15, (COALESCE(p_defender_rating, 1000) - COALESCE(p_attacker_rating, 1000)) / 30));
  IF p_attacker_win THEN
    IF COALESCE(p_same_opponent_today, 0) >= 2 THEN
      RETURN 0;
    END IF;
    v_win_base := GREATEST(8, 25 + v_shift);
    IF COALESCE(p_same_opponent_today, 0) = 1 THEN
      RETURN GREATEST(1, v_win_base / 2);
    END IF;
    RETURN v_win_base;
  END IF;
  RETURN LEAST(-5, GREATEST(-30, -15 + v_shift));
END;
$$;
REVOKE ALL ON FUNCTION public.arena_rating_delta(integer, integer, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_rating_delta(integer, integer, boolean, integer) TO service_role;

UPDATE public.vip_config
SET
  eligible_sources = CASE
    WHEN NOT ('arena_attempt' = ANY(eligible_sources)) THEN array_append(eligible_sources, 'arena_attempt')
    ELSE eligible_sources
  END,
  levels = (
    SELECT jsonb_agg(
      entry
      || jsonb_build_object(
        'arenaDailyAttempts', public.arena_daily_attempt_limit((entry->>'level')::integer),
        'arenaDailyPurchases', public.arena_daily_purchase_limit((entry->>'level')::integer)
      )
      ORDER BY (entry->>'level')::integer
    )
    FROM jsonb_array_elements(levels) AS entry
  ),
  updated_at = now()
WHERE id = 'default';

CREATE OR REPLACE FUNCTION public.get_arena_attempt_status(p_telegram_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_day date := (v_now AT TIME ZONE 'UTC')::date;
  v_resets_at timestamptz := ((v_day + 1)::timestamp AT TIME ZONE 'UTC');
  v_save jsonb;
  v_vip integer := 0;
  v_used integer := 0;
  v_extra integer := 0;
  v_daily_limit integer;
  v_max_purchases integer;
  v_available integer;
  v_purchases_remaining integer;
  v_next_cost integer;
BEGIN
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id;
  IF v_save IS NOT NULL THEN
    v_vip := GREATEST(
      GREATEST(0, LEAST(15, COALESCE((v_save->>'vip')::integer, 0))),
      public.vip_level_for_exp(GREATEST(0, COALESCE((v_save->>'vipExp')::bigint, 0)))
    );
  END IF;

  SELECT used_attempts, extra_purchased
  INTO v_used, v_extra
  FROM public.arena_daily_attempts
  WHERE telegram_id = p_telegram_id AND day = v_day;

  v_used := COALESCE(v_used, 0);
  v_extra := COALESCE(v_extra, 0);
  v_daily_limit := public.arena_daily_attempt_limit(v_vip);
  v_max_purchases := public.arena_daily_purchase_limit(v_vip);
  v_available := GREATEST(0, v_daily_limit + v_extra - v_used);
  v_purchases_remaining := GREATEST(0, v_max_purchases - v_extra);
  v_next_cost := CASE WHEN v_purchases_remaining > 0 THEN public.arena_attempt_purchase_cost(v_extra + 1) ELSE NULL END;

  RETURN jsonb_build_object(
    'vip', v_vip,
    'dailyLimit', v_daily_limit,
    'usedAttempts', v_used,
    'extraPurchased', v_extra,
    'available', v_available,
    'maxPurchases', v_max_purchases,
    'purchasesRemaining', v_purchases_remaining,
    'nextPurchaseCost', v_next_cost,
    'serverNow', v_now,
    'resetsAt', v_resets_at
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_arena_attempt_status(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_arena_attempt_status(bigint) TO service_role;

CREATE OR REPLACE FUNCTION public.buy_arena_attempt(
  p_telegram_id bigint,
  p_request_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_day date := (v_now AT TIME ZONE 'UTC')::date;
  v_save jsonb;
  v_existing public.arena_attempt_purchases%ROWTYPE;
  v_daily public.arena_daily_attempts%ROWTYPE;
  v_vip integer;
  v_max_purchases integer;
  v_next_index integer;
  v_cost integer;
  v_diamonds bigint;
  v_vip_exp bigint;
  v_new_vip integer;
BEGIN
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN
    RAISE EXCEPTION 'INVALID_REQUEST';
  END IF;

  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);

  SELECT * INTO v_existing
  FROM public.arena_attempt_purchases
  WHERE telegram_id = p_telegram_id AND request_id = p_request_id;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'save', v_save,
      'attempts', public.get_arena_attempt_status(p_telegram_id),
      'cost', v_existing.diamonds_spent,
      'purchaseIndex', v_existing.purchase_index,
      'idempotent', true
    );
  END IF;

  INSERT INTO public.arena_daily_attempts (telegram_id, day, used_attempts, extra_purchased)
  VALUES (p_telegram_id, v_day, 0, 0)
  ON CONFLICT (telegram_id, day) DO NOTHING;

  SELECT * INTO v_daily
  FROM public.arena_daily_attempts
  WHERE telegram_id = p_telegram_id AND day = v_day
  FOR UPDATE;

  v_vip := GREATEST(
    GREATEST(0, LEAST(15, COALESCE((v_save->>'vip')::integer, 0))),
    public.vip_level_for_exp(GREATEST(0, COALESCE((v_save->>'vipExp')::bigint, 0)))
  );
  v_max_purchases := public.arena_daily_purchase_limit(v_vip);
  IF v_daily.extra_purchased >= v_max_purchases THEN
    RAISE EXCEPTION 'ARENA_BUY_LIMIT_REACHED';
  END IF;

  v_next_index := v_daily.extra_purchased + 1;
  v_cost := public.arena_attempt_purchase_cost(v_next_index);
  IF v_cost IS NULL OR v_cost <= 0 THEN
    RAISE EXCEPTION 'ARENA_BUY_LIMIT_REACHED';
  END IF;

  v_diamonds := GREATEST(0, COALESCE((v_save->>'diamonds')::bigint, 0));
  IF v_diamonds < v_cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_DIAMONDS';
  END IF;

  v_vip_exp := GREATEST(0, COALESCE((v_save->>'vipExp')::bigint, 0)) + v_cost;
  v_new_vip := GREATEST(v_vip, public.vip_level_for_exp(v_vip_exp));

  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(v_diamonds - v_cost), true);
  v_save := jsonb_set(v_save, '{vipExp}', to_jsonb(v_vip_exp), true);
  v_save := jsonb_set(v_save, '{vip}', to_jsonb(v_new_vip), true);

  UPDATE public.game_saves
  SET data = v_save, updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond')
  WHERE telegram_id = p_telegram_id;

  INSERT INTO public.vip_exp_ledger (
    telegram_id, source, request_id, diamonds_spent, vip_exp_delta, vip_exp_after, vip_level_after, meta
  ) VALUES (
    p_telegram_id, 'arena_attempt', p_request_id, v_cost, v_cost, v_vip_exp, v_new_vip,
    jsonb_build_object('day', v_day, 'purchaseIndex', v_next_index)
  )
  ON CONFLICT (telegram_id, source, request_id) DO NOTHING;

  UPDATE public.arena_daily_attempts
  SET extra_purchased = v_next_index, updated_at = v_now
  WHERE telegram_id = p_telegram_id AND day = v_day;

  INSERT INTO public.arena_attempt_purchases (
    telegram_id, day, request_id, purchase_index, diamonds_spent, vip_level
  ) VALUES (
    p_telegram_id, v_day, p_request_id, v_next_index, v_cost, v_new_vip
  );

  RETURN jsonb_build_object(
    'save', v_save,
    'attempts', public.get_arena_attempt_status(p_telegram_id),
    'cost', v_cost,
    'purchaseIndex', v_next_index,
    'idempotent', false
  );
END;
$$;
REVOKE ALL ON FUNCTION public.buy_arena_attempt(bigint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buy_arena_attempt(bigint, text) TO service_role;

CREATE OR REPLACE FUNCTION public.record_arena_battle(
  p_attacker_id bigint,
  p_defender_id bigint,
  p_attacker_name text,
  p_defender_name text,
  p_attacker_win boolean,
  p_seed bigint,
  p_request_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_now timestamptz := now();
  v_day date := (v_now AT TIME ZONE 'UTC')::date;
  v_attacker public.arena_profiles%ROWTYPE;
  v_defender public.arena_profiles%ROWTYPE;
  v_existing public.arena_battles%ROWTYPE;
  v_daily public.arena_daily_attempts%ROWTYPE;
  v_attacker_save jsonb;
  v_vip integer := 0;
  v_daily_limit integer;
  v_available integer;
  v_same_opponent_today integer := 0;
  v_delta integer;
  v_attacker_rating integer;
  v_defender_rating integer;
  v_gold integer;
BEGIN
  IF p_attacker_id = p_defender_id THEN RAISE EXCEPTION 'SAME_PLAYER'; END IF;
  IF p_seed < 1 OR p_seed > 2147483647 THEN RAISE EXCEPTION 'INVALID_SEED'; END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF length(p_attacker_name) < 1 OR length(p_attacker_name) > 64 OR length(p_defender_name) < 1 OR length(p_defender_name) > 64 THEN
    RAISE EXCEPTION 'INVALID_PLAYER_NAME';
  END IF;

  PERFORM 1 FROM public.game_saves WHERE telegram_id IN (p_attacker_id, p_defender_id) ORDER BY telegram_id FOR UPDATE;
  PERFORM 1 FROM public.arena_profiles WHERE telegram_id IN (p_attacker_id, p_defender_id) ORDER BY telegram_id FOR UPDATE;
  SELECT * INTO v_attacker FROM public.arena_profiles WHERE telegram_id = p_attacker_id;
  SELECT * INTO v_defender FROM public.arena_profiles WHERE telegram_id = p_defender_id;
  IF v_attacker.telegram_id IS NULL THEN RAISE EXCEPTION 'ATTACKER_NOT_FOUND'; END IF;
  IF v_defender.telegram_id IS NULL THEN RAISE EXCEPTION 'OPPONENT_NOT_FOUND'; END IF;

  SELECT * INTO v_existing FROM public.arena_battles WHERE attacker_id = p_attacker_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_existing.defender_id <> p_defender_id OR v_existing.seed <> p_seed OR v_existing.attacker_win <> p_attacker_win THEN
      RAISE EXCEPTION 'REQUEST_CONFLICT';
    END IF;
    RETURN jsonb_build_object(
      'attackerRating', v_existing.attacker_rating,
      'defenderRating', v_existing.defender_rating,
      'delta', v_existing.rating_delta,
      'gold', CASE WHEN v_existing.attacker_win THEN 20000 ELSE 2000 END,
      'repeatCapped', (v_existing.attacker_win AND v_existing.rating_delta = 0),
      'attempts', public.get_arena_attempt_status(p_attacker_id)
    );
  END IF;

  SELECT data INTO v_attacker_save FROM public.game_saves WHERE telegram_id = p_attacker_id;
  IF v_attacker_save IS NULL THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_vip := GREATEST(
    GREATEST(0, LEAST(15, COALESCE((v_attacker_save->>'vip')::integer, 0))),
    public.vip_level_for_exp(GREATEST(0, COALESCE((v_attacker_save->>'vipExp')::bigint, 0)))
  );

  INSERT INTO public.arena_daily_attempts (telegram_id, day, used_attempts, extra_purchased)
  VALUES (p_attacker_id, v_day, 0, 0)
  ON CONFLICT (telegram_id, day) DO NOTHING;

  SELECT * INTO v_daily
  FROM public.arena_daily_attempts
  WHERE telegram_id = p_attacker_id AND day = v_day
  FOR UPDATE;

  v_daily_limit := public.arena_daily_attempt_limit(v_vip);
  v_available := v_daily_limit + v_daily.extra_purchased - v_daily.used_attempts;
  IF v_available <= 0 THEN
    RAISE EXCEPTION 'ARENA_NO_ATTEMPTS';
  END IF;

  UPDATE public.arena_daily_attempts
  SET used_attempts = v_daily.used_attempts + 1, updated_at = v_now
  WHERE telegram_id = p_attacker_id AND day = v_day;

  SELECT count(*)::integer INTO v_same_opponent_today
  FROM public.arena_battles
  WHERE attacker_id = p_attacker_id
    AND defender_id = p_defender_id
    AND (created_at AT TIME ZONE 'UTC')::date = v_day;

  v_delta := public.arena_rating_delta(v_attacker.rating, v_defender.rating, p_attacker_win, v_same_opponent_today);
  v_gold := CASE WHEN p_attacker_win THEN 20000 ELSE 2000 END;
  v_attacker_rating := GREATEST(0, v_attacker.rating + v_delta);
  v_defender_rating := GREATEST(0, v_defender.rating - v_delta);

  UPDATE public.arena_profiles SET
    rating = v_attacker_rating,
    wins = wins + CASE WHEN p_attacker_win THEN 1 ELSE 0 END,
    losses = losses + CASE WHEN p_attacker_win THEN 0 ELSE 1 END,
    player_name = p_attacker_name,
    updated_at = v_now
  WHERE telegram_id = p_attacker_id;

  UPDATE public.arena_profiles SET
    rating = v_defender_rating,
    wins = wins + CASE WHEN p_attacker_win THEN 0 ELSE 1 END,
    losses = losses + CASE WHEN p_attacker_win THEN 1 ELSE 0 END,
    updated_at = v_now
  WHERE telegram_id = p_defender_id;

  INSERT INTO public.arena_battles(
    attacker_id, defender_id, attacker_name, defender_name, attacker_win,
    rating_delta, attacker_rating, defender_rating, seed, request_id
  ) VALUES (
    p_attacker_id, p_defender_id, p_attacker_name, p_defender_name, p_attacker_win,
    v_delta, v_attacker_rating, v_defender_rating, p_seed, p_request_id
  );

  UPDATE public.game_saves SET data = jsonb_set(
    jsonb_set(
      jsonb_set(COALESCE(data, '{}'::jsonb), '{gold}', to_jsonb(COALESCE((data->>'gold')::bigint, 0) + v_gold), true),
      '{arenaPoints}', to_jsonb(v_attacker_rating), true
    ),
    '{stats,battles}', to_jsonb(COALESCE((data->'stats'->>'battles')::integer, 0) + 1), true
  ), updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') WHERE telegram_id = p_attacker_id;

  UPDATE public.game_saves SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{arenaPoints}', to_jsonb(v_defender_rating), true), updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond')
  WHERE telegram_id = p_defender_id;

  RETURN jsonb_build_object(
    'attackerRating', v_attacker_rating,
    'defenderRating', v_defender_rating,
    'delta', v_delta,
    'gold', v_gold,
    'sameOpponentToday', v_same_opponent_today,
    'repeatCapped', (p_attacker_win AND v_same_opponent_today >= 2),
    'attempts', public.get_arena_attempt_status(p_attacker_id)
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint, text) TO service_role;