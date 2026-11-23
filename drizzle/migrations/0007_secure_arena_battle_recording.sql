ALTER TABLE public.arena_battles ADD COLUMN request_id text NOT NULL DEFAULT gen_random_uuid()::text;
CREATE UNIQUE INDEX arena_battles_request_idx ON public.arena_battles (attacker_id, request_id);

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
  v_attacker public.arena_profiles%ROWTYPE;
  v_defender public.arena_profiles%ROWTYPE;
  v_existing public.arena_battles%ROWTYPE;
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
      'gold', CASE WHEN v_existing.attacker_win THEN 20000 ELSE 2000 END
    );
  END IF;

  v_delta := CASE WHEN p_attacker_win THEN 25 ELSE -15 END;
  v_gold := CASE WHEN p_attacker_win THEN 20000 ELSE 2000 END;
  v_attacker_rating := GREATEST(0, v_attacker.rating + v_delta);
  v_defender_rating := GREATEST(0, v_defender.rating - v_delta);

  UPDATE public.arena_profiles SET
    rating = v_attacker_rating,
    wins = wins + CASE WHEN p_attacker_win THEN 1 ELSE 0 END,
    losses = losses + CASE WHEN p_attacker_win THEN 0 ELSE 1 END,
    player_name = p_attacker_name,
    updated_at = now()
  WHERE telegram_id = p_attacker_id;

  UPDATE public.arena_profiles SET
    rating = v_defender_rating,
    wins = wins + CASE WHEN p_attacker_win THEN 0 ELSE 1 END,
    losses = losses + CASE WHEN p_attacker_win THEN 1 ELSE 0 END,
    updated_at = now()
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
  ), updated_at = now() WHERE telegram_id = p_attacker_id;

  UPDATE public.game_saves SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{arenaPoints}', to_jsonb(v_defender_rating), true), updated_at = now()
  WHERE telegram_id = p_defender_id;

  RETURN jsonb_build_object(
    'attackerRating', v_attacker_rating,
    'defenderRating', v_defender_rating,
    'delta', v_delta,
    'gold', v_gold
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint, text) TO service_role;
REVOKE ALL ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint) FROM PUBLIC, anon, authenticated;