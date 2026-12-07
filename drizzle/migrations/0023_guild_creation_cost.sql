CREATE OR REPLACE FUNCTION public.create_guild_paid(
  p_telegram_id bigint,
  p_name text,
  p_emblem text,
  p_description text,
  p_language text,
  p_entry text,
  p_min_level integer,
  p_player_name text,
  p_request_id text,
  p_expected_cost integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cost integer := 30000;
  v_save jsonb;
  v_history jsonb;
  v_entry jsonb;
  v_diamonds bigint;
  v_vip_exp bigint;
  v_new_vip integer;
  v_guild uuid;
  v_member uuid;
BEGIN
  IF p_expected_cost IS DISTINCT FROM v_cost THEN RAISE EXCEPTION 'COST_MISMATCH'; END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF p_name IS NULL OR length(btrim(p_name)) < 3 OR length(btrim(p_name)) > 24
     OR p_name !~ '^[\p{L}\p{N} ''\-]+$' THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF p_emblem NOT IN ('lion','dragon','phoenix','wolf') THEN RAISE EXCEPTION 'INVALID_EMBLEM'; END IF;
  IF p_language NOT IN ('pt','en','es') THEN RAISE EXCEPTION 'INVALID_LANGUAGE'; END IF;
  IF p_entry NOT IN ('free','approval') THEN RAISE EXCEPTION 'INVALID_ENTRY'; END IF;
  IF p_min_level IS NULL OR p_min_level < 1 OR p_min_level > 999 THEN RAISE EXCEPTION 'INVALID_MIN_LEVEL'; END IF;
  IF p_description IS NULL OR length(p_description) > 120 THEN RAISE EXCEPTION 'INVALID_DESCRIPTION'; END IF;
  IF p_player_name IS NULL OR length(p_player_name) > 64 THEN RAISE EXCEPTION 'INVALID_PLAYER_NAME'; END IF;

  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_history := COALESCE(v_save->'guildCreationHistory', '[]'::jsonb);

  SELECT entry INTO v_entry FROM jsonb_array_elements(v_history) AS entry
    WHERE entry->>'requestId' = p_request_id LIMIT 1;
  IF FOUND THEN
    IF v_entry->>'name' IS DISTINCT FROM btrim(p_name) THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
    RETURN jsonb_build_object('guildId', v_entry->>'guildId', 'charged', 0, 'data', v_save);
  END IF;

  SELECT guild_id INTO v_member FROM public.guild_members WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF v_member IS NOT NULL THEN RAISE EXCEPTION 'ALREADY_IN_GUILD'; END IF;

  v_diamonds := COALESCE((v_save->>'diamonds')::bigint, 0);
  IF v_diamonds < v_cost THEN RAISE EXCEPTION 'INSUFFICIENT_DIAMONDS'; END IF;

  IF EXISTS (SELECT 1 FROM public.guilds WHERE name = btrim(p_name)) THEN RAISE EXCEPTION 'NAME_TAKEN'; END IF;

  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(v_diamonds - v_cost), true);
  v_vip_exp := GREATEST(0, COALESCE((v_save->>'vipExp')::bigint, 0)) + v_cost;
  v_new_vip := GREATEST(COALESCE((v_save->>'vip')::integer, 0), public.vip_level_for_exp(v_vip_exp));
  v_save := jsonb_set(v_save, '{vipExp}', to_jsonb(v_vip_exp), true);
  v_save := jsonb_set(v_save, '{vip}', to_jsonb(v_new_vip), true);

  INSERT INTO public.vip_exp_ledger (
    telegram_id, source, request_id, diamonds_spent, vip_exp_delta, vip_exp_after, vip_level_after, meta
  ) VALUES (
    p_telegram_id, 'guild_creation', p_request_id, v_cost, v_cost, v_vip_exp, v_new_vip,
    jsonb_build_object('name', btrim(p_name))
  ) ON CONFLICT (telegram_id, source, request_id) DO NOTHING;

  BEGIN
    INSERT INTO public.guilds (name, created_by, emblem, description, language, entry, min_level)
    VALUES (btrim(p_name), p_telegram_id, p_emblem, p_description, p_language, p_entry, p_min_level)
    RETURNING id INTO v_guild;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'NAME_TAKEN';
  END;

  INSERT INTO public.guild_members (telegram_id, guild_id, role, player_name)
  VALUES (p_telegram_id, v_guild, 'leader', p_player_name);

  v_history := (
    SELECT COALESCE(jsonb_agg(entry), '[]'::jsonb) FROM (
      SELECT entry FROM jsonb_array_elements(v_history) AS entry ORDER BY (entry->>'at') DESC NULLS LAST LIMIT 9
    ) old_entries
  ) || jsonb_build_array(jsonb_build_object(
    'requestId', p_request_id, 'guildId', v_guild::text, 'name', btrim(p_name),
    'diamonds', v_cost, 'at', now()
  ));
  v_save := jsonb_set(v_save, '{guildCreationHistory}', v_history, true);

  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  RETURN jsonb_build_object('guildId', v_guild::text, 'charged', v_cost, 'data', v_save);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_guild_paid(bigint, text, text, text, text, text, integer, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_guild_paid(bigint, text, text, text, text, text, integer, text, text, integer) TO service_role;