CREATE TABLE public.social_missions (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9_]{3,64}$'),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  description text NOT NULL CHECK (char_length(trim(description)) BETWEEN 1 AND 300),
  channel_username text NOT NULL CHECK (char_length(trim(channel_username)) BETWEEN 2 AND 120),
  channel_url text NOT NULL CHECK (channel_url ~ '^https://t\.me/[A-Za-z0-9_+/?=-]{3,200}$'),
  reward_gold integer NOT NULL CHECK (reward_gold > 0 AND reward_gold <= 10000000),
  icon_key text NOT NULL DEFAULT 'banner' CHECK (icon_key IN ('banner', 'chest', 'scroll', 'ambassador')),
  sort_order integer NOT NULL DEFAULT 100,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.social_missions TO service_role;
ALTER TABLE public.social_missions ENABLE ROW LEVEL SECURITY;

INSERT INTO public.social_missions (id, title, description, channel_username, channel_url, reward_gold, icon_key, sort_order, active)
VALUES
  ('social_join_chat', 'Comunidade do Multiverso', 'Entre no grupo oficial do jogo no Telegram.', '@IdleMultiverseChat', 'https://t.me/IdleMultiverseChat', 10000, 'banner', 1, true),
  ('social_join_payouts', 'Tesouros do Multiverso', 'Entre no canal oficial de pagamentos.', '@IdleMultiversePayouts', 'https://t.me/IdleMultiversePayouts', 10000, 'chest', 2, true),
  ('social_join_news', 'Notícias do Multiverso', 'Entre no canal oficial de notícias e atualizações.', '@IdleMultiverseNews', 'https://t.me/IdleMultiverseNews', 10000, 'scroll', 3, true);

CREATE TABLE public.social_mission_claims (
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),
  mission_id text NOT NULL REFERENCES public.social_missions(id),
  reward_gold integer NOT NULL CHECK (reward_gold > 0),
  verified_status text NOT NULL CHECK (verified_status IN ('creator', 'administrator', 'member', 'restricted')),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (telegram_id, mission_id)
);

CREATE INDEX idx_social_mission_claims_mission_claimed ON public.social_mission_claims (mission_id, claimed_at DESC);

GRANT ALL ON public.social_mission_claims TO service_role;
ALTER TABLE public.social_mission_claims ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_social_mission(
  p_telegram_id bigint,
  p_mission_id text,
  p_verified_status text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_mission public.social_missions%ROWTYPE;
  v_data jsonb;
  v_before bigint;
  v_history jsonb;
  v_quests jsonb;
  v_claim_key text;
  v_id text := gen_random_uuid()::text;
  v_inserted bigint;
BEGIN
  IF p_verified_status NOT IN ('creator', 'administrator', 'member', 'restricted') THEN
    RAISE EXCEPTION 'INVALID_MEMBER_STATUS';
  END IF;

  SELECT data INTO v_data
  FROM public.game_saves
  WHERE telegram_id = p_telegram_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAVE_NOT_FOUND';
  END IF;

  SELECT * INTO v_mission
  FROM public.social_missions
  WHERE id = p_mission_id;
  IF NOT FOUND OR NOT v_mission.active THEN
    RAISE EXCEPTION 'MISSION_INACTIVE';
  END IF;

  INSERT INTO public.social_mission_claims (telegram_id, mission_id, reward_gold, verified_status)
  VALUES (p_telegram_id, v_mission.id, v_mission.reward_gold, p_verified_status)
  ON CONFLICT (telegram_id, mission_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RETURN jsonb_build_object(
      'claimed', true,
      'credited', false,
      'reward_gold', 0,
      'data', v_data
    );
  END IF;

  v_before := COALESCE((v_data->>'gold')::bigint, 0);
  IF v_before < 0 OR v_before > (9007199254738991 - v_mission.reward_gold) THEN
    RAISE EXCEPTION 'INVALID_BALANCE';
  END IF;

  v_history := COALESCE(v_data->'virtualCurrencyHistory', '[]'::jsonb)
    || jsonb_build_array(jsonb_build_object(
      'id', v_id || ':gold',
      'at', now(),
      'currency', 'gold',
      'before', v_before,
      'after', v_before + v_mission.reward_gold,
      'delta', v_mission.reward_gold,
      'source', 'save_snapshot'
    ));
  SELECT COALESCE(jsonb_agg(value ORDER BY ordinal), '[]'::jsonb)
  INTO v_history
  FROM jsonb_array_elements(v_history) WITH ORDINALITY AS e(value, ordinal)
  WHERE ordinal > jsonb_array_length(v_history) - 200;

  v_claim_key := 'special:' || v_mission.id;
  v_quests := COALESCE(v_data->'questsClaimed', '[]'::jsonb);
  IF NOT (v_quests @> to_jsonb(ARRAY[v_claim_key])) THEN
    v_quests := v_quests || jsonb_build_array(v_claim_key);
  END IF;

  v_data := jsonb_set(v_data, '{gold}', to_jsonb(v_before + v_mission.reward_gold), true);
  v_data := jsonb_set(v_data, '{virtualCurrencyHistory}', v_history, true);
  v_data := jsonb_set(v_data, '{questsClaimed}', v_quests, true);

  UPDATE public.game_saves
  SET data = v_data,
      updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 millisecond')
  WHERE telegram_id = p_telegram_id;

  RETURN jsonb_build_object(
    'claimed', true,
    'credited', true,
    'reward_gold', v_mission.reward_gold,
    'data', v_data
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_social_mission(bigint, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_social_mission(bigint, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_upsert_social_mission(
  p_actor_id bigint,
  p_id text,
  p_title text,
  p_description text,
  p_channel_username text,
  p_channel_url text,
  p_reward_gold integer,
  p_icon_key text DEFAULT 'banner',
  p_sort_order integer DEFAULT 100,
  p_active boolean DEFAULT true
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_before public.social_missions%ROWTYPE;
  v_has_before boolean := false;
  v_after public.social_missions%ROWTYPE;
BEGIN
  IF NOT public.is_admin_telegram_user(p_actor_id) THEN
    RAISE EXCEPTION 'ADMIN_FORBIDDEN';
  END IF;

  SELECT * INTO v_before FROM public.social_missions WHERE id = p_id FOR UPDATE;
  v_has_before := FOUND;

  INSERT INTO public.social_missions (
    id, title, description, channel_username, channel_url, reward_gold, icon_key, sort_order, active, updated_at
  ) VALUES (
    trim(p_id),
    trim(p_title),
    trim(p_description),
    trim(p_channel_username),
    trim(p_channel_url),
    p_reward_gold,
    COALESCE(NULLIF(trim(p_icon_key), ''), 'banner'),
    COALESCE(p_sort_order, 100),
    COALESCE(p_active, true),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    channel_username = EXCLUDED.channel_username,
    channel_url = EXCLUDED.channel_url,
    reward_gold = EXCLUDED.reward_gold,
    icon_key = EXCLUDED.icon_key,
    sort_order = EXCLUDED.sort_order,
    active = EXCLUDED.active,
    updated_at = now()
  RETURNING * INTO v_after;

  INSERT INTO public.vip_audit_logs (actor_telegram_id, action, before_data, after_data, note)
  VALUES (
    p_actor_id,
    'social_mission_upsert',
    CASE WHEN v_has_before THEN to_jsonb(v_before) ELSE '{}'::jsonb END,
    to_jsonb(v_after),
    'Social mission upsert: ' || v_after.id
  );

  RETURN to_jsonb(v_after);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_social_mission(bigint, text, text, text, text, text, integer, text, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_social_mission(bigint, text, text, text, text, text, integer, text, integer, boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_toggle_social_mission(
  p_actor_id bigint,
  p_id text,
  p_active boolean
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_before public.social_missions%ROWTYPE;
  v_after public.social_missions%ROWTYPE;
BEGIN
  IF NOT public.is_admin_telegram_user(p_actor_id) THEN
    RAISE EXCEPTION 'ADMIN_FORBIDDEN';
  END IF;

  SELECT * INTO v_before FROM public.social_missions WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MISSION_NOT_FOUND';
  END IF;

  UPDATE public.social_missions
  SET active = p_active, updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_after;

  INSERT INTO public.vip_audit_logs (actor_telegram_id, action, before_data, after_data, note)
  VALUES (
    p_actor_id,
    'social_mission_toggle',
    to_jsonb(v_before),
    to_jsonb(v_after),
    'Social mission toggle: ' || v_after.id
  );

  RETURN to_jsonb(v_after);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_toggle_social_mission(bigint, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_toggle_social_mission(bigint, text, boolean) TO service_role;