ALTER TABLE public.game_saves ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
UPDATE public.game_saves SET created_at = LEAST(created_at, updated_at);

CREATE TABLE public.diamond_economy_config (
  id text PRIMARY KEY DEFAULT 'default',
  mining_enabled boolean NOT NULL DEFAULT true,
  campaign_milestones_enabled boolean NOT NULL DEFAULT true,
  rates_per_day jsonb NOT NULL DEFAULT '{"n":0,"r":0,"sr":100,"ssr":260,"ur":350,"lr":460}'::jsonb,
  daily_account_cap integer NOT NULL DEFAULT 30 CHECK (daily_account_cap >= 0),
  storage_cap_hours integer NOT NULL DEFAULT 24 CHECK (storage_cap_hours >= 1 AND storage_cap_hours <= 168),
  min_account_age_days integer NOT NULL DEFAULT 7 CHECK (min_account_age_days >= 0),
  min_campaign_stage integer NOT NULL DEFAULT 30 CHECK (min_campaign_stage >= 0),
  min_hero_level integer NOT NULL DEFAULT 30 CHECK (min_hero_level >= 1),
  slot_unlock_stages integer[] NOT NULL DEFAULT ARRAY[30, 60, 100, 200, 350],
  campaign_reward_5 integer NOT NULL DEFAULT 5 CHECK (campaign_reward_5 >= 0),
  campaign_reward_10 integer NOT NULL DEFAULT 15 CHECK (campaign_reward_10 >= 0),
  campaign_reward_50 integer NOT NULL DEFAULT 30 CHECK (campaign_reward_50 >= 0),
  free_diamonds_withdrawable boolean NOT NULL DEFAULT false,
  ton_per_10k_diamonds numeric(12,6) NOT NULL DEFAULT 1.0,
  max_requests_per_minute integer NOT NULL DEFAULT 25 CHECK (max_requests_per_minute >= 5),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.diamond_economy_config TO service_role;
ALTER TABLE public.diamond_economy_config ENABLE ROW LEVEL SECURITY;
INSERT INTO public.diamond_economy_config (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.diamond_accounts (
  telegram_id bigint PRIMARY KEY REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  purchased_diamonds bigint NOT NULL DEFAULT 0 CHECK (purchased_diamonds >= 0),
  free_earned_diamonds bigint NOT NULL DEFAULT 0 CHECK (free_earned_diamonds >= 0),
  mined_diamonds bigint NOT NULL DEFAULT 0 CHECK (mined_diamonds >= 0),
  campaign_diamonds bigint NOT NULL DEFAULT 0 CHECK (campaign_diamonds >= 0),
  withdrawable_diamonds bigint NOT NULL DEFAULT 0 CHECK (withdrawable_diamonds >= 0),
  non_withdrawable_balance bigint NOT NULL DEFAULT 0 CHECK (non_withdrawable_balance >= 0),
  total_spent_diamonds bigint NOT NULL DEFAULT 0 CHECK (total_spent_diamonds >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.diamond_accounts TO service_role;
ALTER TABLE public.diamond_accounts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.diamond_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  bucket text NOT NULL CHECK (bucket IN ('purchased','free','mining','campaign','spend','withdrawal')),
  amount bigint NOT NULL,
  withdrawable_delta bigint NOT NULL DEFAULT 0,
  source text NOT NULL,
  request_id text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (telegram_id, source, request_id)
);
GRANT ALL ON public.diamond_ledger TO service_role;
ALTER TABLE public.diamond_ledger ENABLE ROW LEVEL SECURITY;
CREATE INDEX diamond_ledger_user_idx ON public.diamond_ledger (telegram_id, created_at DESC);
CREATE INDEX diamond_ledger_metrics_idx ON public.diamond_ledger (created_at DESC, bucket);

CREATE TABLE public.hero_mining_state (
  telegram_id bigint PRIMARY KEY REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  slots jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(slots) = 'array' AND jsonb_array_length(slots) <= 5),
  uncollected_micro bigint NOT NULL DEFAULT 0 CHECK (uncollected_micro >= 0),
  last_settled_at timestamptz NOT NULL DEFAULT now(),
  daily_day date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
  daily_mined_micro bigint NOT NULL DEFAULT 0 CHECK (daily_mined_micro >= 0),
  daily_collected_diamonds integer NOT NULL DEFAULT 0 CHECK (daily_collected_diamonds >= 0),
  total_mined_diamonds bigint NOT NULL DEFAULT 0 CHECK (total_mined_diamonds >= 0),
  temple_theme text NOT NULL DEFAULT 'default' CHECK (temple_theme IN ('default','astral','imperial')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hero_mining_state TO service_role;
ALTER TABLE public.hero_mining_state ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.hero_mining_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  request_id text NOT NULL,
  day date NOT NULL,
  diamonds_collected integer NOT NULL CHECK (diamonds_collected >= 0),
  micro_remaining bigint NOT NULL CHECK (micro_remaining >= 0),
  active_heroes jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (telegram_id, request_id)
);
GRANT ALL ON public.hero_mining_collections TO service_role;
ALTER TABLE public.hero_mining_collections ENABLE ROW LEVEL SECURITY;
CREATE INDEX hero_mining_collections_user_idx ON public.hero_mining_collections (telegram_id, created_at DESC);

CREATE TABLE public.hero_mining_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('assign','remove','swap','collect','rarity_sync','theme')),
  diamonds_delta integer NOT NULL DEFAULT 0,
  micro_snapshot bigint NOT NULL DEFAULT 0,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hero_mining_history TO service_role;
ALTER TABLE public.hero_mining_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX hero_mining_history_user_idx ON public.hero_mining_history (telegram_id, created_at DESC);

CREATE TABLE public.campaign_milestone_claims (
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  stage integer NOT NULL CHECK (stage >= 5 AND stage % 5 = 0),
  milestone_kind text NOT NULL CHECK (milestone_kind IN ('stage_5','stage_10','stage_50')),
  diamonds_awarded integer NOT NULL CHECK (diamonds_awarded > 0),
  request_id text NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (telegram_id, stage),
  UNIQUE (telegram_id, request_id)
);
GRANT ALL ON public.campaign_milestone_claims TO service_role;
ALTER TABLE public.campaign_milestone_claims ENABLE ROW LEVEL SECURITY;
CREATE INDEX campaign_milestone_claims_user_idx ON public.campaign_milestone_claims (telegram_id, claimed_at DESC);

CREATE TABLE public.economy_request_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL,
  action text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.economy_request_log TO service_role;
ALTER TABLE public.economy_request_log ENABLE ROW LEVEL SECURITY;
CREATE INDEX economy_request_log_rate_idx ON public.economy_request_log (telegram_id, created_at DESC);

CREATE TABLE public.economy_suspicious_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL,
  reason text NOT NULL,
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high')),
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','cleared','confirmed')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by bigint,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.economy_suspicious_flags TO service_role;
ALTER TABLE public.economy_suspicious_flags ENABLE ROW LEVEL SECURITY;
CREATE INDEX economy_suspicious_flags_status_idx ON public.economy_suspicious_flags (status, created_at DESC);

CREATE OR REPLACE FUNCTION public.log_economy_request_and_monitor(
  p_telegram_id bigint,
  p_action text,
  p_meta jsonb DEFAULT '{}'::jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limit integer := 25;
  v_recent integer := 0;
BEGIN
  SELECT max_requests_per_minute INTO v_limit FROM public.diamond_economy_config WHERE id = 'default';
  INSERT INTO public.economy_request_log (telegram_id, action, meta) VALUES (p_telegram_id, p_action, COALESCE(p_meta, '{}'::jsonb));
  SELECT count(*)::integer INTO v_recent
  FROM public.economy_request_log
  WHERE telegram_id = p_telegram_id AND created_at >= now() - interval '1 minute';
  IF v_recent > COALESCE(v_limit, 25) THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.economy_suspicious_flags
      WHERE telegram_id = p_telegram_id AND reason = 'high_request_frequency' AND created_at >= now() - interval '10 minutes'
    ) THEN
      INSERT INTO public.economy_suspicious_flags (telegram_id, reason, severity, details)
      VALUES (p_telegram_id, 'high_request_frequency', 'medium', jsonb_build_object('action', p_action, 'requestsPerMinute', v_recent, 'threshold', v_limit));
    END IF;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.log_economy_request_and_monitor(bigint, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_economy_request_and_monitor(bigint, text, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.record_diamond_accounting(
  p_telegram_id bigint,
  p_bucket text,
  p_amount bigint,
  p_source text,
  p_request_id text,
  p_meta jsonb DEFAULT '{}'::jsonb
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.diamond_economy_config%ROWTYPE;
  v_withdrawable_delta bigint := 0;
  v_acc public.diamond_accounts%ROWTYPE;
  v_consume_non_w bigint := 0;
  v_consume_w bigint := 0;
BEGIN
  IF p_amount = 0 THEN RETURN false; END IF;
  SELECT * INTO v_cfg FROM public.diamond_economy_config WHERE id = 'default';
  INSERT INTO public.diamond_accounts (telegram_id) VALUES (p_telegram_id) ON CONFLICT (telegram_id) DO NOTHING;
  SELECT * INTO v_acc FROM public.diamond_accounts WHERE telegram_id = p_telegram_id FOR UPDATE;

  IF p_bucket = 'purchased' THEN
    v_withdrawable_delta := GREATEST(0, p_amount);
  ELSIF p_bucket IN ('free', 'mining', 'campaign') THEN
    v_withdrawable_delta := CASE WHEN COALESCE(v_cfg.free_diamonds_withdrawable, false) THEN GREATEST(0, p_amount) ELSE 0 END;
  ELSIF p_bucket = 'withdrawal' THEN
    v_withdrawable_delta := -ABS(p_amount);
  END IF;

  BEGIN
    INSERT INTO public.diamond_ledger (telegram_id, bucket, amount, withdrawable_delta, source, request_id, meta)
    VALUES (p_telegram_id, p_bucket, p_amount, v_withdrawable_delta, p_source, p_request_id, COALESCE(p_meta, '{}'::jsonb));
  EXCEPTION WHEN unique_violation THEN
    RETURN false;
  END;

  IF p_bucket = 'purchased' AND p_amount > 0 THEN
    UPDATE public.diamond_accounts SET
      purchased_diamonds = purchased_diamonds + p_amount,
      withdrawable_diamonds = withdrawable_diamonds + p_amount,
      updated_at = now()
    WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'mining' AND p_amount > 0 THEN
    UPDATE public.diamond_accounts SET
      mined_diamonds = mined_diamonds + p_amount,
      withdrawable_diamonds = withdrawable_diamonds + v_withdrawable_delta,
      non_withdrawable_balance = non_withdrawable_balance + CASE WHEN v_withdrawable_delta = 0 THEN p_amount ELSE 0 END,
      updated_at = now()
    WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'campaign' AND p_amount > 0 THEN
    UPDATE public.diamond_accounts SET
      campaign_diamonds = campaign_diamonds + p_amount,
      withdrawable_diamonds = withdrawable_diamonds + v_withdrawable_delta,
      non_withdrawable_balance = non_withdrawable_balance + CASE WHEN v_withdrawable_delta = 0 THEN p_amount ELSE 0 END,
      updated_at = now()
    WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'free' AND p_amount > 0 THEN
    UPDATE public.diamond_accounts SET
      free_earned_diamonds = free_earned_diamonds + p_amount,
      withdrawable_diamonds = withdrawable_diamonds + v_withdrawable_delta,
      non_withdrawable_balance = non_withdrawable_balance + CASE WHEN v_withdrawable_delta = 0 THEN p_amount ELSE 0 END,
      updated_at = now()
    WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'spend' THEN
    v_consume_non_w := LEAST(v_acc.non_withdrawable_balance, ABS(p_amount));
    v_consume_w := LEAST(v_acc.withdrawable_diamonds, ABS(p_amount) - v_consume_non_w);
    UPDATE public.diamond_accounts SET
      non_withdrawable_balance = GREATEST(0, non_withdrawable_balance - v_consume_non_w),
      withdrawable_diamonds = GREATEST(0, withdrawable_diamonds - v_consume_w),
      total_spent_diamonds = total_spent_diamonds + ABS(p_amount),
      updated_at = now()
    WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'withdrawal' THEN
    UPDATE public.diamond_accounts SET
      withdrawable_diamonds = GREATEST(0, withdrawable_diamonds - ABS(p_amount)),
      updated_at = now()
    WHERE telegram_id = p_telegram_id;
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.record_diamond_accounting(bigint, text, bigint, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_diamond_accounting(bigint, text, bigint, text, text, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.mining_settle_locked(
  p_telegram_id bigint,
  p_rarity_updates jsonb DEFAULT NULL
) RETURNS public.hero_mining_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_day date := (v_now AT TIME ZONE 'UTC')::date;
  v_cfg public.diamond_economy_config%ROWTYPE;
  v_state public.hero_mining_state%ROWTYPE;
  v_rate_per_day bigint := 0;
  v_dt_sec numeric := 0;
  v_storage_cap_micro bigint := 0;
  v_daily_cap_micro bigint := 0;
  v_remaining_daily_micro bigint := 0;
  v_room_storage bigint := 0;
  v_raw_accrual bigint := 0;
  v_added_micro bigint := 0;
  v_new_slots jsonb;
  v_rarity_changed boolean := false;
BEGIN
  SELECT * INTO v_cfg FROM public.diamond_economy_config WHERE id = 'default';
  INSERT INTO public.hero_mining_state (telegram_id, last_settled_at, daily_day)
  VALUES (p_telegram_id, v_now, v_day)
  ON CONFLICT (telegram_id) DO NOTHING;

  SELECT * INTO v_state FROM public.hero_mining_state WHERE telegram_id = p_telegram_id FOR UPDATE;

  -- Daily UTC reset (does not reset uncollected_micro; unused daily cap never carries over)
  IF v_state.daily_day < v_day THEN
    v_state.daily_day := v_day;
    v_state.daily_mined_micro := 0;
    v_state.daily_collected_diamonds := 0;
  END IF;

  -- Sum current active slots daily rate from config
  SELECT COALESCE(SUM(GREATEST(0, COALESCE((v_cfg.rates_per_day->>(elem->>'rarity'))::bigint, 0))), 0)
  INTO v_rate_per_day
  FROM jsonb_array_elements(v_state.slots) AS elem;

  v_dt_sec := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_state.last_settled_at)));

  IF v_cfg.mining_enabled AND v_rate_per_day > 0 AND v_dt_sec > 0 THEN
    v_storage_cap_micro := (v_rate_per_day * 1000000 * v_cfg.storage_cap_hours) / 24;
    IF v_cfg.daily_account_cap > 0 THEN
      v_daily_cap_micro := v_cfg.daily_account_cap::bigint * 1000000;
      v_storage_cap_micro := LEAST(v_storage_cap_micro, v_daily_cap_micro);
      v_remaining_daily_micro := GREATEST(0, v_daily_cap_micro - v_state.daily_mined_micro);
    ELSE
      v_remaining_daily_micro := v_storage_cap_micro;
    END IF;

    v_room_storage := GREATEST(0, v_storage_cap_micro - v_state.uncollected_micro);
    v_raw_accrual := FLOOR((v_rate_per_day::numeric * 1000000 * v_dt_sec) / 86400.0)::bigint;
    v_added_micro := GREATEST(0, LEAST(v_raw_accrual, v_room_storage, v_remaining_daily_micro));
    v_state.uncollected_micro := v_state.uncollected_micro + v_added_micro;
    v_state.daily_mined_micro := v_state.daily_mined_micro + v_added_micro;
  END IF;

  -- After settling at previous rates, apply any hero rarity evolutions without resetting accumulated micro-diamonds
  IF p_rarity_updates IS NOT NULL AND jsonb_typeof(p_rarity_updates) = 'object' AND jsonb_array_length(v_state.slots) > 0 THEN
    SELECT
      COALESCE(jsonb_agg(
        jsonb_build_object(
          'slot', (elem->>'slot')::integer,
          'heroId', elem->>'heroId',
          'rarity', COALESCE(p_rarity_updates->>(elem->>'heroId'), elem->>'rarity'),
          'ratePerDay', GREATEST(0, COALESCE((v_cfg.rates_per_day->>COALESCE(p_rarity_updates->>(elem->>'heroId'), elem->>'rarity'))::integer, 0)),
          'assignedAt', elem->>'assignedAt'
        )
        ORDER BY (elem->>'slot')::integer
      ), '[]'::jsonb),
      BOOL_OR(COALESCE(p_rarity_updates->>(elem->>'heroId'), elem->>'rarity') IS DISTINCT FROM (elem->>'rarity'))
    INTO v_new_slots, v_rarity_changed
    FROM jsonb_array_elements(v_state.slots) AS elem;

    IF v_rarity_changed THEN
      v_state.slots := v_new_slots;
      INSERT INTO public.hero_mining_history (telegram_id, event_type, micro_snapshot, meta)
      VALUES (p_telegram_id, 'rarity_sync', v_state.uncollected_micro, jsonb_build_object('slots', v_new_slots));
    END IF;
  END IF;

  UPDATE public.hero_mining_state SET
    slots = v_state.slots,
    uncollected_micro = v_state.uncollected_micro,
    last_settled_at = v_now,
    daily_day = v_state.daily_day,
    daily_mined_micro = v_state.daily_mined_micro,
    daily_collected_diamonds = v_state.daily_collected_diamonds,
    updated_at = v_now
  WHERE telegram_id = p_telegram_id
  RETURNING * INTO v_state;

  RETURN v_state;
END;
$$;
REVOKE ALL ON FUNCTION public.mining_settle_locked(bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mining_settle_locked(bigint, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.mining_get_status(
  p_telegram_id bigint,
  p_rarity_updates jsonb DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_day date := (v_now AT TIME ZONE 'UTC')::date;
  v_resets_at timestamptz := ((v_day + 1)::timestamp AT TIME ZONE 'UTC');
  v_cfg public.diamond_economy_config%ROWTYPE;
  v_save_row public.game_saves%ROWTYPE;
  v_state public.hero_mining_state%ROWTYPE;
  v_acc public.diamond_accounts%ROWTYPE;
  v_cleared_stage integer := 0;
  v_account_age_days numeric := 0;
  v_vip integer := 0;
  v_unlocked_slots integer := 0;
  v_rate_per_day bigint := 0;
  v_storage_cap_micro bigint := 0;
  v_daily_cap_micro bigint := 0;
  v_seconds_to_full integer := 0;
  v_history jsonb := '[]'::jsonb;
  v_week_mined bigint := 0;
  v_s integer;
BEGIN
  SELECT * INTO v_cfg FROM public.diamond_economy_config WHERE id = 'default';
  SELECT * INTO v_save_row FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;

  v_state := public.mining_settle_locked(p_telegram_id, p_rarity_updates);
  INSERT INTO public.diamond_accounts (telegram_id) VALUES (p_telegram_id) ON CONFLICT (telegram_id) DO NOTHING;
  SELECT * INTO v_acc FROM public.diamond_accounts WHERE telegram_id = p_telegram_id;

  v_cleared_stage := GREATEST(0, COALESCE((v_save_row.data->>'stage')::integer, 1) - 1);
  v_account_age_days := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_save_row.created_at)) / 86400.0);
  v_vip := GREATEST(
    GREATEST(0, LEAST(15, COALESCE((v_save_row.data->>'vip')::integer, 0))),
    public.vip_level_for_exp(GREATEST(0, COALESCE((v_save_row.data->>'vipExp')::bigint, 0)))
  );

  IF v_account_age_days >= v_cfg.min_account_age_days AND v_cleared_stage >= v_cfg.min_campaign_stage THEN
    FOREACH v_s IN ARRAY v_cfg.slot_unlock_stages LOOP
      IF v_cleared_stage >= v_s THEN v_unlocked_slots := v_unlocked_slots + 1; END IF;
    END LOOP;
  END IF;

  SELECT COALESCE(SUM(GREATEST(0, COALESCE((v_cfg.rates_per_day->>(elem->>'rarity'))::bigint, 0))), 0)
  INTO v_rate_per_day
  FROM jsonb_array_elements(v_state.slots) AS elem;

  v_storage_cap_micro := (v_rate_per_day * 1000000 * v_cfg.storage_cap_hours) / 24;
  IF v_cfg.daily_account_cap > 0 THEN
    v_daily_cap_micro := v_cfg.daily_account_cap::bigint * 1000000;
    IF v_rate_per_day > 0 THEN
      v_storage_cap_micro := LEAST(v_storage_cap_micro, v_daily_cap_micro);
    END IF;
  END IF;

  IF v_cfg.mining_enabled AND v_rate_per_day > 0 AND v_state.uncollected_micro < v_storage_cap_micro THEN
    v_seconds_to_full := CEIL(((v_storage_cap_micro - v_state.uncollected_micro)::numeric * 86400.0) / (v_rate_per_day::numeric * 1000000))::integer;
  ELSE
    v_seconds_to_full := 0;
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(h)), '[]'::jsonb) INTO v_history
  FROM (
    SELECT id, event_type AS "eventType", diamonds_delta AS "diamondsDelta", meta, created_at AS "at"
    FROM public.hero_mining_history
    WHERE telegram_id = p_telegram_id
    ORDER BY created_at DESC
    LIMIT 20
  ) h;

  SELECT COALESCE(SUM(diamonds_collected), 0) INTO v_week_mined
  FROM public.hero_mining_collections
  WHERE telegram_id = p_telegram_id AND created_at >= v_now - interval '7 days';

  RETURN jsonb_build_object(
    'enabled', v_cfg.mining_enabled,
    'vip', v_vip,
    'accountAgeDays', FLOOR(v_account_age_days)::integer,
    'minAccountAgeDays', v_cfg.min_account_age_days,
    'clearedStage', v_cleared_stage,
    'minCampaignStage', v_cfg.min_campaign_stage,
    'minHeroLevel', v_cfg.min_hero_level,
    'slotUnlockStages', to_jsonb(v_cfg.slot_unlock_stages),
    'unlockedSlots', v_unlocked_slots,
    'ratesPerDay', v_cfg.rates_per_day,
    'slots', v_state.slots,
    'ratePerDay', v_rate_per_day,
    'ratePerHour', ROUND(v_rate_per_day::numeric / 24.0, 2),
    'uncollectedMicro', v_state.uncollected_micro,
    'claimableDiamonds', (v_state.uncollected_micro / 1000000)::integer,
    'storageCapMicro', v_storage_cap_micro,
    'storageCapHours', v_cfg.storage_cap_hours,
    'dailyCap', v_cfg.daily_account_cap,
    'dailyMinedMicro', v_state.daily_mined_micro,
    'dailyCollected', v_state.daily_collected_diamonds,
    'totalMined', v_state.total_mined_diamonds,
    'weekMined', v_week_mined,
    'secondsToFull', v_seconds_to_full,
    'templeTheme', v_state.temple_theme,
    'serverNow', v_now,
    'resetsAt', v_resets_at,
    'accounting', jsonb_build_object(
      'purchased', v_acc.purchased_diamonds,
      'freeEarned', v_acc.free_earned_diamonds,
      'mined', v_acc.mined_diamonds,
      'campaign', v_acc.campaign_diamonds,
      'withdrawable', GREATEST(0, COALESCE((v_save_row.data->>'diamonds')::bigint, 0) - v_acc.non_withdrawable_balance),
      'nonWithdrawable', v_acc.non_withdrawable_balance
    ),
    'history', v_history
  );
END;
$$;
REVOKE ALL ON FUNCTION public.mining_get_status(bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mining_get_status(bigint, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.mining_set_slot(
  p_telegram_id bigint,
  p_slot integer,
  p_hero_id text,
  p_effective_rarity text,
  p_hero_level integer,
  p_rarity_updates jsonb DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_cfg public.diamond_economy_config%ROWTYPE;
  v_save_row public.game_saves%ROWTYPE;
  v_state public.hero_mining_state%ROWTYPE;
  v_cleared_stage integer := 0;
  v_account_age_days numeric := 0;
  v_req_stage integer;
  v_rate integer := 0;
  v_prev_hero text;
  v_new_slots jsonb;
  v_event text;
BEGIN
  PERFORM public.log_economy_request_and_monitor(p_telegram_id, 'mining_set_slot', jsonb_build_object('slot', p_slot, 'heroId', p_hero_id));
  SELECT * INTO v_cfg FROM public.diamond_economy_config WHERE id = 'default';
  IF NOT v_cfg.mining_enabled THEN RAISE EXCEPTION 'MINING_DISABLED'; END IF;
  IF p_slot < 1 OR p_slot > array_length(v_cfg.slot_unlock_stages, 1) THEN RAISE EXCEPTION 'INVALID_SLOT'; END IF;

  SELECT * INTO v_save_row FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;

  v_cleared_stage := GREATEST(0, COALESCE((v_save_row.data->>'stage')::integer, 1) - 1);
  v_account_age_days := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_save_row.created_at)) / 86400.0);
  v_req_stage := v_cfg.slot_unlock_stages[p_slot];

  IF v_account_age_days < v_cfg.min_account_age_days THEN RAISE EXCEPTION 'MINING_ACCOUNT_TOO_NEW'; END IF;
  IF v_cleared_stage < v_cfg.min_campaign_stage OR v_cleared_stage < v_req_stage THEN RAISE EXCEPTION 'MINING_STAGE_LOCKED'; END IF;

  -- Settle accrued production BEFORE changing slots so accumulated micro-diamonds are preserved 100%
  v_state := public.mining_settle_locked(p_telegram_id, p_rarity_updates);

  SELECT elem->>'heroId' INTO v_prev_hero
  FROM jsonb_array_elements(v_state.slots) AS elem
  WHERE (elem->>'slot')::integer = p_slot
  LIMIT 1;

  IF p_hero_id IS NOT NULL AND p_hero_id <> '' THEN
    IF p_hero_level < v_cfg.min_hero_level THEN RAISE EXCEPTION 'MINING_HERO_LEVEL_LOW'; END IF;
    v_rate := GREATEST(0, COALESCE((v_cfg.rates_per_day->>p_effective_rarity)::integer, 0));
    IF v_rate <= 0 THEN RAISE EXCEPTION 'MINING_RARITY_INELIGIBLE'; END IF;

    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_state.slots) AS elem
      WHERE elem->>'heroId' = p_hero_id AND (elem->>'slot')::integer <> p_slot
    ) THEN
      RAISE EXCEPTION 'MINING_DUPLICATE_HERO';
    END IF;

    SELECT COALESCE(jsonb_agg(item ORDER BY (item->>'slot')::integer), '[]'::jsonb)
    INTO v_new_slots
    FROM (
      SELECT elem AS item FROM jsonb_array_elements(v_state.slots) AS elem WHERE (elem->>'slot')::integer <> p_slot
      UNION ALL
      SELECT jsonb_build_object(
        'slot', p_slot,
        'heroId', p_hero_id,
        'rarity', p_effective_rarity,
        'ratePerDay', v_rate,
        'assignedAt', v_now
      ) AS item
    ) s;
    v_event := CASE WHEN v_prev_hero IS NULL THEN 'assign' ELSE 'swap' END;
  ELSE
    SELECT COALESCE(jsonb_agg(elem ORDER BY (elem->>'slot')::integer), '[]'::jsonb)
    INTO v_new_slots
    FROM jsonb_array_elements(v_state.slots) AS elem
    WHERE (elem->>'slot')::integer <> p_slot;
    v_event := 'remove';
  END IF;

  UPDATE public.hero_mining_state SET
    slots = v_new_slots,
    last_settled_at = v_now,
    updated_at = v_now
  WHERE telegram_id = p_telegram_id;

  INSERT INTO public.hero_mining_history (telegram_id, event_type, micro_snapshot, meta)
  VALUES (p_telegram_id, v_event, v_state.uncollected_micro, jsonb_build_object('slot', p_slot, 'heroId', p_hero_id, 'previousHeroId', v_prev_hero, 'rarity', p_effective_rarity));

  RETURN public.mining_get_status(p_telegram_id, NULL);
END;
$$;
REVOKE ALL ON FUNCTION public.mining_set_slot(bigint, integer, text, text, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mining_set_slot(bigint, integer, text, text, integer, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.mining_collect(
  p_telegram_id bigint,
  p_request_id text,
  p_rarity_updates jsonb DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_day date := (v_now AT TIME ZONE 'UTC')::date;
  v_cfg public.diamond_economy_config%ROWTYPE;
  v_save jsonb;
  v_state public.hero_mining_state%ROWTYPE;
  v_existing public.hero_mining_collections%ROWTYPE;
  v_whole integer;
  v_rem bigint;
  v_cap_left integer;
BEGIN
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  PERFORM public.log_economy_request_and_monitor(p_telegram_id, 'mining_collect', jsonb_build_object('requestId', p_request_id));

  SELECT * INTO v_cfg FROM public.diamond_economy_config WHERE id = 'default';
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);

  SELECT * INTO v_existing FROM public.hero_mining_collections
  WHERE telegram_id = p_telegram_id AND request_id = p_request_id;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'collected', v_existing.diamonds_collected,
      'microRemaining', v_existing.micro_remaining,
      'idempotent', true,
      'save', v_save,
      'status', public.mining_get_status(p_telegram_id, p_rarity_updates)
    );
  END IF;

  IF NOT v_cfg.mining_enabled THEN RAISE EXCEPTION 'MINING_DISABLED'; END IF;

  v_state := public.mining_settle_locked(p_telegram_id, p_rarity_updates);
  v_whole := (v_state.uncollected_micro / 1000000)::integer;
  IF v_cfg.daily_account_cap > 0 THEN
    v_cap_left := GREATEST(0, v_cfg.daily_account_cap - v_state.daily_collected_diamonds);
    v_whole := LEAST(v_whole, v_cap_left);
  END IF;
  IF v_whole <= 0 THEN RAISE EXCEPTION 'MINING_NOTHING_TO_COLLECT'; END IF;

  v_rem := v_state.uncollected_micro - (v_whole::bigint * 1000000);

  UPDATE public.hero_mining_state SET
    uncollected_micro = v_rem,
    daily_collected_diamonds = daily_collected_diamonds + v_whole,
    total_mined_diamonds = total_mined_diamonds + v_whole,
    updated_at = v_now
  WHERE telegram_id = p_telegram_id;

  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(COALESCE((v_save->>'diamonds')::bigint, 0) + v_whole), true);
  UPDATE public.game_saves
  SET data = v_save, updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond')
  WHERE telegram_id = p_telegram_id;

  INSERT INTO public.hero_mining_collections (telegram_id, request_id, day, diamonds_collected, micro_remaining, active_heroes)
  VALUES (p_telegram_id, p_request_id, v_day, v_whole, v_rem, v_state.slots);

  INSERT INTO public.hero_mining_history (telegram_id, event_type, diamonds_delta, micro_snapshot, meta)
  VALUES (p_telegram_id, 'collect', v_whole, v_rem, jsonb_build_object('requestId', p_request_id));

  PERFORM public.record_diamond_accounting(p_telegram_id, 'mining', v_whole, 'mining_collect', p_request_id, jsonb_build_object('day', v_day));

  RETURN jsonb_build_object(
    'collected', v_whole,
    'microRemaining', v_rem,
    'idempotent', false,
    'save', v_save,
    'status', public.mining_get_status(p_telegram_id, NULL)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.mining_collect(bigint, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mining_collect(bigint, text, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.mining_set_temple_theme(
  p_telegram_id bigint,
  p_theme text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_save jsonb;
  v_vip integer := 0;
BEGIN
  IF p_theme NOT IN ('default', 'astral', 'imperial') THEN RAISE EXCEPTION 'INVALID_THEME'; END IF;
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_vip := GREATEST(
    GREATEST(0, LEAST(15, COALESCE((v_save->>'vip')::integer, 0))),
    public.vip_level_for_exp(GREATEST(0, COALESCE((v_save->>'vipExp')::bigint, 0)))
  );
  IF p_theme <> 'default' AND v_vip < 5 THEN RAISE EXCEPTION 'VIP_LEVEL_REQUIRED'; END IF;

  INSERT INTO public.hero_mining_state (telegram_id, temple_theme)
  VALUES (p_telegram_id, p_theme)
  ON CONFLICT (telegram_id) DO UPDATE SET temple_theme = EXCLUDED.temple_theme, updated_at = now();

  INSERT INTO public.hero_mining_history (telegram_id, event_type, meta)
  VALUES (p_telegram_id, 'theme', jsonb_build_object('theme', p_theme));

  RETURN public.mining_get_status(p_telegram_id, NULL);
END;
$$;
REVOKE ALL ON FUNCTION public.mining_set_temple_theme(bigint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mining_set_temple_theme(bigint, text) TO service_role;

CREATE OR REPLACE FUNCTION public.record_campaign_milestone(
  p_telegram_id bigint,
  p_stage integer,
  p_request_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.diamond_economy_config%ROWTYPE;
  v_kind text;
  v_reward integer := 0;
  v_inserted integer := 0;
BEGIN
  SELECT * INTO v_cfg FROM public.diamond_economy_config WHERE id = 'default';
  IF NOT v_cfg.campaign_milestones_enabled OR p_stage < 5 OR p_stage % 5 <> 0 THEN
    RETURN jsonb_build_object('awarded', 0, 'alreadyClaimed', false);
  END IF;

  IF p_stage % 50 = 0 THEN
    v_kind := 'stage_50'; v_reward := v_cfg.campaign_reward_50;
  ELSIF p_stage % 10 = 0 THEN
    v_kind := 'stage_10'; v_reward := v_cfg.campaign_reward_10;
  ELSE
    v_kind := 'stage_5'; v_reward := v_cfg.campaign_reward_5;
  END IF;

  IF v_reward <= 0 THEN
    RETURN jsonb_build_object('awarded', 0, 'alreadyClaimed', false);
  END IF;

  INSERT INTO public.campaign_milestone_claims (telegram_id, stage, milestone_kind, diamonds_awarded, request_id)
  VALUES (p_telegram_id, p_stage, v_kind, v_reward, p_request_id)
  ON CONFLICT (telegram_id, stage) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RETURN jsonb_build_object('awarded', 0, 'alreadyClaimed', true, 'kind', v_kind);
  END IF;

  PERFORM public.record_diamond_accounting(
    p_telegram_id, 'campaign', v_reward, 'campaign_milestone', p_request_id,
    jsonb_build_object('stage', p_stage, 'kind', v_kind)
  );
  RETURN jsonb_build_object('awarded', v_reward, 'alreadyClaimed', false, 'kind', v_kind);
END;
$$;
REVOKE ALL ON FUNCTION public.record_campaign_milestone(bigint, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_campaign_milestone(bigint, integer, text) TO service_role;

CREATE OR REPLACE FUNCTION public.wallet_confirm_deposit(p_reference text, p_tx_hash text, p_received_nano bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_tx public.wallet_transactions; v_save jsonb;
BEGIN
  SELECT * INTO v_tx FROM public.wallet_transactions WHERE reference = p_reference AND kind = 'deposit' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'TX_NOT_FOUND'; END IF;
  IF v_tx.status = 'confirmed' THEN RETURN NULL; END IF;
  IF p_received_nano < v_tx.gross_nano THEN RAISE EXCEPTION 'AMOUNT_TOO_LOW'; END IF;
  IF EXISTS (SELECT 1 FROM public.wallet_transactions WHERE tx_hash = p_tx_hash) THEN RAISE EXCEPTION 'TX_ALREADY_USED'; END IF;
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = v_tx.telegram_id FOR UPDATE;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(COALESCE((v_save->>'diamonds')::bigint, 0) + v_tx.gems), true);
  v_save := jsonb_set(v_save, '{walletNet}', to_jsonb(COALESCE((v_save->>'walletNet')::bigint, 0) + v_tx.gems), true);
  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = v_tx.telegram_id;
  UPDATE public.wallet_transactions SET status = 'confirmed', tx_hash = p_tx_hash, updated_at = now() WHERE id = v_tx.id;
  PERFORM public.record_diamond_accounting(v_tx.telegram_id, 'purchased', v_tx.gems, 'ton_deposit', v_tx.reference, jsonb_build_object('txHash', p_tx_hash));
  RETURN v_save;
END $$;

CREATE OR REPLACE FUNCTION public.wallet_request_withdrawal(p_telegram_id bigint, p_request_id text, p_gems bigint, p_destination text, p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_existing public.wallet_transactions;
  v_save jsonb;
  v_balance bigint;
  v_non_w bigint := 0;
  v_free_allowed boolean := false;
  v_gross bigint;
  v_fee bigint;
  v_tx_id uuid;
BEGIN
  IF p_gems < 5000 THEN RAISE EXCEPTION 'MIN_WITHDRAWAL'; END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  SELECT * INTO v_existing FROM public.wallet_transactions WHERE telegram_id = p_telegram_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_existing.gems <> p_gems OR v_existing.kind <> 'withdrawal' THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
    RETURN jsonb_build_object('save', v_save, 'id', v_existing.id);
  END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_balance := COALESCE((v_save->>'diamonds')::bigint, 0);
  IF v_balance < p_gems THEN RAISE EXCEPTION 'INSUFFICIENT_DIAMONDS'; END IF;

  SELECT COALESCE(free_diamonds_withdrawable, false) INTO v_free_allowed FROM public.diamond_economy_config WHERE id = 'default';
  SELECT COALESCE(non_withdrawable_balance, 0) INTO v_non_w FROM public.diamond_accounts WHERE telegram_id = p_telegram_id;
  IF NOT v_free_allowed AND (v_balance - v_non_w) < p_gems THEN
    RAISE EXCEPTION 'NON_WITHDRAWABLE_DIAMONDS';
  END IF;

  v_gross := p_gems * 100000;
  v_fee := v_gross / 10;
  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(v_balance - p_gems), true);
  v_save := jsonb_set(v_save, '{walletNet}', to_jsonb(COALESCE((v_save->>'walletNet')::bigint, 0) - p_gems), true);
  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  INSERT INTO public.wallet_transactions (telegram_id, kind, gems, gross_nano, fee_nano, net_nano, reference, request_id, destination)
  VALUES (p_telegram_id, 'withdrawal', p_gems, v_gross, v_fee, v_gross - v_fee, p_reference, p_request_id, p_destination)
  RETURNING id INTO v_tx_id;
  PERFORM public.record_diamond_accounting(p_telegram_id, 'withdrawal', -p_gems, 'ton_withdrawal', p_request_id, jsonb_build_object('reference', p_reference));
  RETURN jsonb_build_object('save', v_save, 'id', v_tx_id);
END $$;

CREATE OR REPLACE FUNCTION public.get_diamond_economy_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_gen_24h bigint; v_gen_7d bigint; v_gen_30d bigint;
  v_spent_24h bigint; v_spent_7d bigint; v_spent_30d bigint;
  v_circulating bigint;
  v_purchased bigint; v_mined bigint; v_campaign bigint; v_free bigint; v_withdrawable bigint;
  v_active_miners integer;
  v_by_rarity jsonb;
  v_suspicious_count integer;
  v_cfg public.diamond_economy_config%ROWTYPE;
BEGIN
  SELECT * INTO v_cfg FROM public.diamond_economy_config WHERE id = 'default';
  SELECT
    COALESCE(SUM(amount) FILTER (WHERE amount > 0 AND created_at >= v_now - interval '24 hours'), 0),
    COALESCE(SUM(amount) FILTER (WHERE amount > 0 AND created_at >= v_now - interval '7 days'), 0),
    COALESCE(SUM(amount) FILTER (WHERE amount > 0 AND created_at >= v_now - interval '30 days'), 0),
    COALESCE(SUM(ABS(amount)) FILTER (WHERE bucket = 'spend' AND created_at >= v_now - interval '24 hours'), 0),
    COALESCE(SUM(ABS(amount)) FILTER (WHERE bucket = 'spend' AND created_at >= v_now - interval '7 days'), 0),
    COALESCE(SUM(ABS(amount)) FILTER (WHERE bucket = 'spend' AND created_at >= v_now - interval '30 days'), 0)
  INTO v_gen_24h, v_gen_7d, v_gen_30d, v_spent_24h, v_spent_7d, v_spent_30d
  FROM public.diamond_ledger;

  SELECT COALESCE(SUM(GREATEST(0, COALESCE((data->>'diamonds')::bigint, 0))), 0) INTO v_circulating FROM public.game_saves;
  SELECT
    COALESCE(SUM(purchased_diamonds), 0),
    COALESCE(SUM(mined_diamonds), 0),
    COALESCE(SUM(campaign_diamonds), 0),
    COALESCE(SUM(free_earned_diamonds), 0),
    COALESCE(SUM(withdrawable_diamonds), 0)
  INTO v_purchased, v_mined, v_campaign, v_free, v_withdrawable
  FROM public.diamond_accounts;

  SELECT count(*)::integer INTO v_active_miners FROM public.hero_mining_state WHERE jsonb_array_length(slots) > 0;
  SELECT COALESCE(jsonb_object_agg(r, total_rate), '{}'::jsonb) INTO v_by_rarity
  FROM (
    SELECT elem->>'rarity' AS r, SUM(COALESCE((elem->>'ratePerDay')::bigint, 0)) AS total_rate
    FROM public.hero_mining_state, jsonb_array_elements(slots) AS elem
    GROUP BY elem->>'rarity'
  ) sub;

  SELECT count(*)::integer INTO v_suspicious_count FROM public.economy_suspicious_flags WHERE status = 'pending_review';

  RETURN jsonb_build_object(
    'generated24h', v_gen_24h,
    'generated7d', v_gen_7d,
    'generated30d', v_gen_30d,
    'consumed24h', v_spent_24h,
    'consumed7d', v_spent_7d,
    'consumed30d', v_spent_30d,
    'circulatingTotal', v_circulating,
    'purchasedTotal', v_purchased,
    'minedTotal', v_mined,
    'campaignTotal', v_campaign,
    'freeTotal', v_free,
    'withdrawableTotal', v_withdrawable,
    'tonExposure', ROUND((v_withdrawable::numeric / 10000.0) * v_cfg.ton_per_10k_diamonds, 4),
    'activeMiners', v_active_miners,
    'productionByRarity', v_by_rarity,
    'suspiciousPendingCount', v_suspicious_count,
    'config', row_to_json(v_cfg)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_diamond_economy_metrics() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_diamond_economy_metrics() TO service_role;