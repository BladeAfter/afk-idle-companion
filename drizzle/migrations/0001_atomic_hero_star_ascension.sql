CREATE OR REPLACE FUNCTION public.ascend_hero_stars(
  p_telegram_id bigint,
  p_hero_id text,
  p_expected_stars integer,
  p_request_id text,
  p_base_hero jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_save jsonb;
  v_current integer;
  v_next integer;
  v_base_stars integer;
  v_fragments integer;
  v_gold numeric;
  v_cost_fragments integer;
  v_cost_gold numeric;
  v_level integer;
  v_weapon integer;
  v_armor integer;
  v_accessory integer;
  v_boots integer;
  v_level_scale numeric;
  v_star_scale numeric;
  v_speed_scale numeric;
  v_hp bigint;
  v_attack bigint;
  v_defense bigint;
  v_speed bigint;
  v_power bigint;
  v_stats jsonb;
  v_entry jsonb;
  v_history jsonb;
BEGIN
  IF p_hero_id !~ '^[a-z0-9-]{1,64}$' OR p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN
    RAISE EXCEPTION 'INVALID_ASCENSION_INPUT';
  END IF;

  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAVE_NOT_FOUND';
  END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(COALESCE(v_save->'ascensionHistory', '[]'::jsonb)) AS item
    WHERE item.value->>'id' = p_request_id
  ) THEN
    RETURN v_save;
  END IF;

  v_base_stars := COALESCE((p_base_hero->>'stars')::integer, 0);
  IF v_base_stars < 1 OR v_base_stars > 10 THEN
    RAISE EXCEPTION 'INVALID_HERO';
  END IF;
  v_current := LEAST(10, v_base_stars + COALESCE((v_save->'starAscend'->>p_hero_id)::integer, 0));
  IF v_current <> p_expected_stars THEN
    RAISE EXCEPTION 'STALE_ASCENSION';
  END IF;
  IF v_current >= 10 THEN
    RAISE EXCEPTION 'MAX_STARS';
  END IF;
  v_next := v_current + 1;

  SELECT fragments, gold INTO v_cost_fragments, v_cost_gold
  FROM (VALUES
    (1, 10, 1000), (2, 20, 3000), (3, 40, 8000),
    (4, 60, 15000), (5, 100, 30000), (6, 150, 60000),
    (7, 220, 100000), (8, 350, 180000), (9, 500, 300000)
  ) AS costs(stars, fragments, gold)
  WHERE stars = v_current;

  v_fragments := COALESCE((v_save->'shards'->>p_hero_id)::integer, 0);
  v_gold := COALESCE((v_save->>'gold')::numeric, 0);
  IF v_fragments < v_cost_fragments OR v_gold < v_cost_gold THEN
    RAISE EXCEPTION 'INSUFFICIENT_RESOURCES';
  END IF;

  v_level := GREATEST(1, COALESCE((v_save->'heroLevels'->>p_hero_id)::integer, 1));
  v_weapon := GREATEST(0, COALESCE((v_save->'equip'->p_hero_id->>'weapon')::integer, 0));
  v_armor := GREATEST(0, COALESCE((v_save->'equip'->p_hero_id->>'armor')::integer, 0));
  v_accessory := GREATEST(0, COALESCE((v_save->'equip'->p_hero_id->>'accessory')::integer, 0));
  v_boots := GREATEST(0, COALESCE((v_save->'equip'->p_hero_id->>'boots')::integer, 0));
  v_level_scale := 1 + 0.1 * (v_level - 1);
  v_star_scale := (ARRAY[1, 1.2, 1.5, 2, 2.5, 3.2, 4, 5, 6.5, 8])[v_next];
  v_speed_scale := LEAST(1.18, 1 + 0.02 * (v_next - 1));
  v_hp := ROUND((p_base_hero->>'maxHp')::numeric * v_level_scale * v_star_scale * (1 + 0.05 * v_accessory));
  v_attack := ROUND((p_base_hero->>'attack')::numeric * v_level_scale * v_star_scale * (1 + 0.05 * v_weapon));
  v_defense := ROUND((p_base_hero->>'defense')::numeric * v_level_scale * v_star_scale * (1 + 0.05 * v_armor));
  v_speed := ROUND((p_base_hero->>'speed')::numeric * v_speed_scale) + 2 * v_boots;
  v_power := ROUND(v_hp * 0.1 + v_attack * 2 + v_defense * 1.5 + v_speed * 3);
  v_stats := jsonb_build_object('stars', v_next, 'level', v_level, 'maxHp', v_hp, 'attack', v_attack, 'defense', v_defense, 'speed', v_speed, 'power', v_power);
  v_entry := jsonb_build_object('id', p_request_id, 'heroId', p_hero_id, 'fromStars', v_current, 'toStars', v_next, 'fragments', v_cost_fragments, 'gold', v_cost_gold, 'at', (EXTRACT(epoch FROM clock_timestamp()) * 1000)::bigint);
  v_history := jsonb_build_array(v_entry) || COALESCE(v_save->'ascensionHistory', '[]'::jsonb);

  v_save := jsonb_set(v_save, '{gold}', to_jsonb(v_gold - v_cost_gold), true);
  v_save := jsonb_set(v_save, '{shards}', jsonb_set(COALESCE(v_save->'shards', '{}'::jsonb), ARRAY[p_hero_id], to_jsonb(v_fragments - v_cost_fragments), true), true);
  v_save := jsonb_set(v_save, '{starAscend}', jsonb_set(COALESCE(v_save->'starAscend', '{}'::jsonb), ARRAY[p_hero_id], to_jsonb(COALESCE((v_save->'starAscend'->>p_hero_id)::integer, 0) + 1), true), true);
  v_save := jsonb_set(v_save, '{calculatedStats}', jsonb_set(COALESCE(v_save->'calculatedStats', '{}'::jsonb), ARRAY[p_hero_id], v_stats, true), true);
  v_save := jsonb_set(v_save, '{ascensionHistory}', v_history, true);
  v_save := jsonb_set(v_save, '{stats,upgrades}', to_jsonb(COALESCE((v_save->'stats'->>'upgrades')::integer, 0) + 1), true);

  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  RETURN v_save;
END;
$$;

REVOKE ALL ON FUNCTION public.ascend_hero_stars(bigint, text, integer, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ascend_hero_stars(bigint, text, integer, text, jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.ascend_hero_stars(bigint, text, integer, text, jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.ascend_hero_stars(bigint, text, integer, text, jsonb) TO service_role;