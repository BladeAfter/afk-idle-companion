UPDATE public.diamond_economy_config
SET daily_account_cap = 0, updated_at = now()
WHERE id = 'default';

CREATE TABLE public.admin_telegram_users (
  telegram_id bigint PRIMARY KEY,
  note text NOT NULL DEFAULT '',
  granted_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_telegram_users TO service_role;
ALTER TABLE public.admin_telegram_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin_telegram_user(p_telegram_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_telegram_users WHERE telegram_id = p_telegram_id);
$$;
REVOKE ALL ON FUNCTION public.is_admin_telegram_user(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_telegram_user(bigint) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_update_diamond_config(
  p_actor_id bigint,
  p_patch jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_before public.diamond_economy_config%ROWTYPE;
  v_after public.diamond_economy_config%ROWTYPE;
BEGIN
  IF NOT public.is_admin_telegram_user(p_actor_id) THEN RAISE EXCEPTION 'ADMIN_FORBIDDEN'; END IF;
  SELECT * INTO v_before FROM public.diamond_economy_config WHERE id = 'default' FOR UPDATE;

  UPDATE public.diamond_economy_config SET
    mining_enabled = COALESCE((p_patch->>'mining_enabled')::boolean, mining_enabled),
    campaign_milestones_enabled = COALESCE((p_patch->>'campaign_milestones_enabled')::boolean, campaign_milestones_enabled),
    rates_per_day = COALESCE(p_patch->'rates_per_day', rates_per_day),
    daily_account_cap = GREATEST(0, COALESCE((p_patch->>'daily_account_cap')::integer, daily_account_cap)),
    storage_cap_hours = GREATEST(1, LEAST(168, COALESCE((p_patch->>'storage_cap_hours')::integer, storage_cap_hours))),
    min_account_age_days = GREATEST(0, COALESCE((p_patch->>'min_account_age_days')::integer, min_account_age_days)),
    min_campaign_stage = GREATEST(0, COALESCE((p_patch->>'min_campaign_stage')::integer, min_campaign_stage)),
    min_hero_level = GREATEST(1, COALESCE((p_patch->>'min_hero_level')::integer, min_hero_level)),
    slot_unlock_stages = CASE
      WHEN jsonb_typeof(p_patch->'slot_unlock_stages') = 'array' THEN
        ARRAY(SELECT (v)::integer FROM jsonb_array_elements_text(p_patch->'slot_unlock_stages') AS v)
      ELSE slot_unlock_stages
    END,
    campaign_reward_5 = GREATEST(0, COALESCE((p_patch->>'campaign_reward_5')::integer, campaign_reward_5)),
    campaign_reward_10 = GREATEST(0, COALESCE((p_patch->>'campaign_reward_10')::integer, campaign_reward_10)),
    campaign_reward_50 = GREATEST(0, COALESCE((p_patch->>'campaign_reward_50')::integer, campaign_reward_50)),
    free_diamonds_withdrawable = COALESCE((p_patch->>'free_diamonds_withdrawable')::boolean, free_diamonds_withdrawable),
    updated_at = now()
  WHERE id = 'default'
  RETURNING * INTO v_after;

  INSERT INTO public.vip_audit_logs (actor_telegram_id, action, before_data, after_data, note)
  VALUES (p_actor_id, 'diamond_config_update', to_jsonb(v_before), to_jsonb(v_after), 'Diamond economy config update');

  RETURN to_jsonb(v_after);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_update_diamond_config(bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_diamond_config(bigint, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_review_suspicious_flag(
  p_actor_id bigint,
  p_flag_id uuid,
  p_status text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.economy_suspicious_flags%ROWTYPE;
BEGIN
  IF NOT public.is_admin_telegram_user(p_actor_id) THEN RAISE EXCEPTION 'ADMIN_FORBIDDEN'; END IF;
  IF p_status NOT IN ('cleared', 'confirmed', 'pending_review') THEN RAISE EXCEPTION 'INVALID_STATUS'; END IF;
  UPDATE public.economy_suspicious_flags SET
    status = p_status,
    reviewed_by = p_actor_id,
    reviewed_at = now()
  WHERE id = p_flag_id
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'FLAG_NOT_FOUND'; END IF;
  RETURN to_jsonb(v_row);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_review_suspicious_flag(bigint, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_suspicious_flag(bigint, uuid, text) TO service_role;