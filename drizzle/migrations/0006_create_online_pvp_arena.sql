CREATE TABLE public.arena_profiles (
  telegram_id bigint PRIMARY KEY,
  player_name text NOT NULL DEFAULT '',
  rating integer NOT NULL DEFAULT 1000 CHECK (rating >= 0 AND rating <= 1000000),
  wins integer NOT NULL DEFAULT 0 CHECK (wins >= 0),
  losses integer NOT NULL DEFAULT 0 CHECK (losses >= 0),
  defense jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(defense) = 'array' AND jsonb_array_length(defense) <= 5),
  defense_power bigint NOT NULL DEFAULT 0 CHECK (defense_power >= 0),
  avatar_hero text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.arena_profiles TO service_role;
ALTER TABLE public.arena_profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.arena_battles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attacker_id bigint NOT NULL,
  defender_id bigint NOT NULL,
  attacker_name text NOT NULL DEFAULT '',
  defender_name text NOT NULL DEFAULT '',
  attacker_win boolean NOT NULL,
  rating_delta integer NOT NULL,
  attacker_rating integer NOT NULL,
  defender_rating integer NOT NULL,
  seed bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (attacker_id <> defender_id)
);
GRANT ALL ON public.arena_battles TO service_role;
ALTER TABLE public.arena_battles ENABLE ROW LEVEL SECURITY;
CREATE INDEX arena_profiles_rating_idx ON public.arena_profiles (rating DESC, telegram_id);
CREATE INDEX arena_battles_attacker_idx ON public.arena_battles (attacker_id, created_at DESC);
CREATE INDEX arena_battles_defender_idx ON public.arena_battles (defender_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.record_arena_battle(
  p_attacker_id bigint,
  p_defender_id bigint,
  p_attacker_name text,
  p_defender_name text,
  p_attacker_win boolean,
  p_seed bigint
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_attacker public.arena_profiles%ROWTYPE;
  v_defender public.arena_profiles%ROWTYPE;
  v_delta integer;
  v_attacker_rating integer;
  v_defender_rating integer;
  v_gold integer;
BEGIN
  IF p_attacker_id = p_defender_id THEN RAISE EXCEPTION 'SAME_PLAYER'; END IF;
  IF p_seed < 1 OR p_seed > 2147483647 THEN RAISE EXCEPTION 'INVALID_SEED'; END IF;
  IF length(p_attacker_name) < 1 OR length(p_attacker_name) > 64 OR length(p_defender_name) < 1 OR length(p_defender_name) > 64 THEN
    RAISE EXCEPTION 'INVALID_PLAYER_NAME';
  END IF;

  SELECT * INTO v_attacker FROM public.arena_profiles WHERE telegram_id = p_attacker_id FOR UPDATE;
  SELECT * INTO v_defender FROM public.arena_profiles WHERE telegram_id = p_defender_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'OPPONENT_NOT_FOUND'; END IF;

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
    rating_delta, attacker_rating, defender_rating, seed
  ) VALUES (
    p_attacker_id, p_defender_id, p_attacker_name, p_defender_name, p_attacker_win,
    v_delta, v_attacker_rating, v_defender_rating, p_seed
  );

  UPDATE public.game_saves SET data = jsonb_set(
    jsonb_set(COALESCE(data, '{}'::jsonb), '{gold}', to_jsonb(COALESCE((data->>'gold')::bigint, 0) + v_gold), true),
    '{arenaPoints}', to_jsonb(v_attacker_rating), true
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
REVOKE ALL ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint) TO service_role;