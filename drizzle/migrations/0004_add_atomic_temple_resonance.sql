CREATE OR REPLACE FUNCTION public.set_temple_resonance(
  p_telegram_id bigint,
  p_hero_ids text[],
  p_team_ids text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_save jsonb;
  v_hero_id text;
BEGIN
  IF cardinality(p_hero_ids) > 100 OR cardinality(p_team_ids) > 5 THEN
    RAISE EXCEPTION 'INVALID_RESONANCE_SIZE';
  END IF;
  IF (cardinality(p_hero_ids) IS DISTINCT FROM cardinality(ARRAY(SELECT DISTINCT unnest(p_hero_ids))))
     OR (cardinality(p_team_ids) IS DISTINCT FROM cardinality(ARRAY(SELECT DISTINCT unnest(p_team_ids)))) THEN
    RAISE EXCEPTION 'DUPLICATE_RESONANCE_HERO';
  END IF;
  IF cardinality(p_hero_ids) = 0 AND cardinality(p_team_ids) <> 0 THEN
    RAISE EXCEPTION 'INVALID_RESONANCE_TEAM';
  END IF;
  FOREACH v_hero_id IN ARRAY (p_hero_ids || p_team_ids) LOOP
    IF v_hero_id !~ '^[a-z0-9-]{1,64}$' THEN
      RAISE EXCEPTION 'INVALID_HERO';
    END IF;
  END LOOP;

  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAVE_NOT_FOUND';
  END IF;
  v_save := jsonb_set(
    COALESCE(v_save, '{}'::jsonb),
    '{resonance}',
    jsonb_build_object('heroIds', to_jsonb(p_hero_ids), 'teamIds', to_jsonb(p_team_ids)),
    true
  );

  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  RETURN v_save;
END;
$$;

REVOKE ALL ON FUNCTION public.set_temple_resonance(bigint, text[], text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_temple_resonance(bigint, text[], text[]) FROM anon;
REVOKE ALL ON FUNCTION public.set_temple_resonance(bigint, text[], text[]) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.set_temple_resonance(bigint, text[], text[]) TO service_role;