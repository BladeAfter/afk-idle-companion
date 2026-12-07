-- 1. Arena League Configuration (single-row editable admin balance parameters)
CREATE TABLE public.arena_league_config (
  id text PRIMARY KEY,
  elo_k integer NOT NULL DEFAULT 32 CHECK (elo_k BETWEEN 4 AND 128),
  season_duration_days integer NOT NULL DEFAULT 15 CHECK (season_duration_days BETWEEN 1 AND 90),
  season_reset_ratio numeric(5,4) NOT NULL DEFAULT 0.5000 CHECK (season_reset_ratio >= 0 AND season_reset_ratio <= 1),
  min_season_battles integer NOT NULL DEFAULT 20 CHECK (min_season_battles BETWEEN 0 AND 500),
  max_repeat_opponent_daily integer NOT NULL DEFAULT 2 CHECK (max_repeat_opponent_daily BETWEEN 1 AND 20),
  supreme_top_limit integer NOT NULL DEFAULT 50 CHECK (supreme_top_limit BETWEEN 1 AND 500),
  leagues jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by bigint
);

GRANT ALL ON public.arena_league_config TO service_role;
REVOKE ALL ON public.arena_league_config FROM anon, authenticated;
ALTER TABLE public.arena_league_config ENABLE ROW LEVEL SECURITY;

INSERT INTO public.arena_league_config (
  id, elo_k, season_duration_days, season_reset_ratio, min_season_battles, max_repeat_opponent_daily, supreme_top_limit, leagues
) VALUES (
  'default',
  32,
  15,
  0.5000,
  20,
  2,
  50,
  '[
    {"id":"iron","order":0,"minRating":0,"maxRating":499,"hasDivisions":true,"promoGold":0,"promoHonor":0,"seasonGold":5000,"seasonHonor":100,"promoTitle":null},
    {"id":"bronze","order":1,"minRating":500,"maxRating":999,"hasDivisions":true,"promoGold":10000,"promoHonor":0,"seasonGold":15000,"seasonHonor":250,"promoTitle":null},
    {"id":"silver","order":2,"minRating":1000,"maxRating":1499,"hasDivisions":true,"promoGold":20000,"promoHonor":0,"seasonGold":25000,"seasonHonor":500,"promoTitle":null},
    {"id":"gold","order":3,"minRating":1500,"maxRating":1999,"hasDivisions":true,"promoGold":30000,"promoHonor":250,"seasonGold":50000,"seasonHonor":750,"promoTitle":null},
    {"id":"platinum","order":4,"minRating":2000,"maxRating":2999,"hasDivisions":true,"promoGold":50000,"promoHonor":500,"seasonGold":75000,"seasonHonor":1000,"promoTitle":null},
    {"id":"emerald","order":5,"minRating":3000,"maxRating":3999,"hasDivisions":true,"promoGold":75000,"promoHonor":750,"seasonGold":100000,"seasonHonor":1250,"promoTitle":null},
    {"id":"diamond","order":6,"minRating":4000,"maxRating":4999,"hasDivisions":true,"promoGold":100000,"promoHonor":1000,"seasonGold":150000,"seasonHonor":1500,"promoTitle":null},
    {"id":"master","order":7,"minRating":5000,"maxRating":6499,"hasDivisions":true,"promoGold":150000,"promoHonor":1250,"seasonGold":200000,"seasonHonor":2000,"promoTitle":null},
    {"id":"grandmaster","order":8,"minRating":6500,"maxRating":7999,"hasDivisions":true,"promoGold":200000,"promoHonor":1500,"seasonGold":300000,"seasonHonor":2500,"promoTitle":null},
    {"id":"legendary","order":9,"minRating":8000,"maxRating":9999,"hasDivisions":true,"promoGold":250000,"promoHonor":2000,"seasonGold":400000,"seasonHonor":3000,"promoTitle":null},
    {"id":"divine","order":10,"minRating":10000,"maxRating":null,"hasDivisions":false,"promoGold":350000,"promoHonor":2500,"seasonGold":500000,"seasonHonor":4000,"promoTitle":null},
    {"id":"supreme","order":11,"minRating":10000,"maxRating":null,"hasDivisions":false,"promoGold":500000,"promoHonor":3000,"seasonGold":750000,"seasonHonor":5000,"promoTitle":"supreme_pioneer"}
  ]'::jsonb
);

-- 2. Competitive Seasons (Season 1 starts immediately with 15-day duration)
CREATE TABLE public.arena_seasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_number integer NOT NULL UNIQUE CHECK (season_number >= 1),
  name text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  duration_days integer NOT NULL DEFAULT 15,
  reset_ratio numeric(5,4) NOT NULL DEFAULT 0.5000,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finalized')),
  finalized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX arena_seasons_one_active_idx ON public.arena_seasons ((status)) WHERE status = 'active';

GRANT ALL ON public.arena_seasons TO service_role;
REVOKE ALL ON public.arena_seasons FROM anon, authenticated;
ALTER TABLE public.arena_seasons ENABLE ROW LEVEL SECURITY;

INSERT INTO public.arena_seasons (season_number, name, started_at, ends_at, duration_days, reset_ratio, status)
VALUES (1, 'Temporada 1', now(), now() + interval '15 days', 15, 0.5000, 'active');

-- 3. Permanent Season Archive & Claimable Rewards
CREATE TABLE public.arena_season_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES public.arena_seasons(id) ON DELETE CASCADE,
  season_number integer NOT NULL,
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  final_rank integer NOT NULL,
  final_rating integer NOT NULL,
  final_league text NOT NULL,
  final_division text,
  battles_played integer NOT NULL DEFAULT 0,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  supreme_rank integer,
  title_key text,
  reward_gold integer NOT NULL DEFAULT 0,
  reward_honor integer NOT NULL DEFAULT 0,
  eligible boolean NOT NULL DEFAULT false,
  claimed_at timestamptz,
  claim_request_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season_id, telegram_id)
);

CREATE INDEX arena_season_results_user_idx ON public.arena_season_results (telegram_id, season_number DESC);
CREATE INDEX arena_season_results_season_rank_idx ON public.arena_season_results (season_id, final_rank ASC);

GRANT ALL ON public.arena_season_results TO service_role;
REVOKE ALL ON public.arena_season_results FROM anon, authenticated;
ALTER TABLE public.arena_season_results ENABLE ROW LEVEL SECURITY;

-- 4. One-Time First Promotion Claims (prevents demote-and-farm permanently)
CREATE TABLE public.arena_promotion_claims (
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  league_id text NOT NULL,
  gold_awarded integer NOT NULL DEFAULT 0,
  honor_awarded integer NOT NULL DEFAULT 0,
  title_key text,
  season_number integer NOT NULL DEFAULT 1,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (telegram_id, league_id)
);

GRANT ALL ON public.arena_promotion_claims TO service_role;
REVOKE ALL ON public.arena_promotion_claims FROM anon, authenticated;
ALTER TABLE public.arena_promotion_claims ENABLE ROW LEVEL SECURITY;

-- 5. Auditable Competitive Rating & Reward History
CREATE TABLE public.arena_rating_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  season_number integer NOT NULL DEFAULT 1,
  event_type text NOT NULL CHECK (event_type IN ('battle', 'promotion', 'demotion', 'season_reset', 'season_reward', 'admin_adjust')),
  rating_before integer NOT NULL,
  rating_after integer NOT NULL,
  delta integer NOT NULL,
  league_before text NOT NULL,
  league_after text NOT NULL,
  gold_awarded integer NOT NULL DEFAULT 0,
  honor_awarded integer NOT NULL DEFAULT 0,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX arena_rating_history_user_idx ON public.arena_rating_history (telegram_id, created_at DESC);
CREATE INDEX arena_rating_history_recent_idx ON public.arena_rating_history (created_at DESC);

GRANT ALL ON public.arena_rating_history TO service_role;
REVOKE ALL ON public.arena_rating_history FROM anon, authenticated;
ALTER TABLE public.arena_rating_history ENABLE ROW LEVEL SECURITY;

-- 6. Extend arena_profiles with competitive league tracking and initialize Season 1 at Iron III (0 points)
ALTER TABLE public.arena_profiles
  ALTER COLUMN rating SET DEFAULT 0,
  ADD COLUMN IF NOT EXISTS highest_league text NOT NULL DEFAULT 'iron',
  ADD COLUMN IF NOT EXISTS highest_rating integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS season_highest_league text NOT NULL DEFAULT 'iron',
  ADD COLUMN IF NOT EXISTS season_highest_rating integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS season_battles integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS active_title text,
  ADD COLUMN IF NOT EXISTS active_title_season integer,
  ADD COLUMN IF NOT EXISTS current_season_number integer NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS arena_profiles_ranking_idx
  ON public.arena_profiles (rating DESC, wins DESC, defense_power DESC, telegram_id ASC);

-- Season 1 launch: every existing account starts in Iron III (0 rating) while preserving heroes, inventory, VIP, Gold, Diamonds, and Honor
UPDATE public.arena_profiles
SET rating = 0,
    wins = 0,
    losses = 0,
    highest_league = 'iron',
    highest_rating = 0,
    season_highest_league = 'iron',
    season_highest_rating = 0,
    season_battles = 0,
    active_title = NULL,
    active_title_season = NULL,
    current_season_number = 1,
    updated_at = now();

UPDATE public.game_saves
SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{arenaPoints}', '0'::jsonb, true),
    updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond');

-- 7. Pure helper SQL functions
CREATE OR REPLACE FUNCTION public.arena_league_order(p_league text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE p_league
    WHEN 'iron' THEN 0
    WHEN 'bronze' THEN 1
    WHEN 'silver' THEN 2
    WHEN 'gold' THEN 3
    WHEN 'platinum' THEN 4
    WHEN 'emerald' THEN 5
    WHEN 'diamond' THEN 6
    WHEN 'master' THEN 7
    WHEN 'grandmaster' THEN 8
    WHEN 'legendary' THEN 9
    WHEN 'divine' THEN 10
    WHEN 'supreme' THEN 11
    ELSE 0
  END;
$$;

CREATE OR REPLACE FUNCTION public.arena_supreme_title_for_rank(p_rank integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_rank = 1 THEN 'emperor'
    WHEN p_rank = 2 THEN 'sovereign'
    WHEN p_rank = 3 THEN 'guardian'
    WHEN p_rank BETWEEN 4 AND 10 THEN 'champion'
    WHEN p_rank BETWEEN 11 AND 50 THEN 'elite'
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.arena_league_for_rating(p_rating integer, p_leagues jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rating integer := GREATEST(0, COALESCE(p_rating, 0));
  v_item jsonb;
  v_chosen jsonb := NULL;
  v_min integer;
  v_max integer;
  v_has_div boolean;
  v_div text := NULL;
  v_span numeric;
  v_step numeric;
BEGIN
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_leagues) AS value ORDER BY (value->>'order')::integer ASC LOOP
    IF (v_item->>'id') = 'supreme' THEN
      CONTINUE;
    END IF;
    v_min := COALESCE((v_item->>'minRating')::integer, 0);
    IF v_rating >= v_min THEN
      v_chosen := v_item;
    END IF;
  END LOOP;

  IF v_chosen IS NULL THEN
    v_chosen := p_leagues->0;
  END IF;

  v_min := COALESCE((v_chosen->>'minRating')::integer, 0);
  v_max := NULLIF(v_chosen->>'maxRating', '')::integer;
  v_has_div := COALESCE((v_chosen->>'hasDivisions')::boolean, false);

  IF v_has_div AND v_max IS NOT NULL AND v_max > v_min THEN
    v_span := (v_max - v_min + 1)::numeric;
    v_step := v_span / 3.0;
    IF v_rating < v_min + floor(v_step) THEN
      v_div := 'III';
    ELSIF v_rating < v_min + floor(v_step * 2.0) THEN
      v_div := 'II';
    ELSE
      v_div := 'I';
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'leagueId', v_chosen->>'id',
    'order', COALESCE((v_chosen->>'order')::integer, 0),
    'division', v_div
  );
END;
$$;

-- Real Elo formula with configurable K (default 32), non-negative rating floor enforced by caller
CREATE OR REPLACE FUNCTION public.arena_elo_delta(
  p_attacker_rating integer,
  p_defender_rating integer,
  p_attacker_win boolean,
  p_k integer DEFAULT 32
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_k numeric := GREATEST(4, LEAST(128, COALESCE(p_k, 32)))::numeric;
  v_expected numeric;
  v_score numeric := CASE WHEN p_attacker_win THEN 1.0 ELSE 0.0 END;
  v_raw integer;
BEGIN
  v_expected := 1.0 / (1.0 + power(10.0, (COALESCE(p_defender_rating, 0) - COALESCE(p_attacker_rating, 0))::numeric / 400.0));
  v_raw := round(v_k * (v_score - v_expected))::integer;
  IF p_attacker_win THEN
    RETURN GREATEST(1, v_raw);
  END IF;
  RETURN LEAST(-1, v_raw);
END;
$$;

-- Update legacy arena_rating_delta signature so any existing direct call also uses Elo K=32 + repeat cap
CREATE OR REPLACE FUNCTION public.arena_rating_delta(
  p_attacker_rating integer,
  p_defender_rating integer,
  p_attacker_win boolean,
  p_same_opponent_today integer
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF COALESCE(p_same_opponent_today, 0) >= 2 THEN
    RETURN 0;
  END IF;
  RETURN public.arena_elo_delta(p_attacker_rating, p_defender_rating, p_attacker_win, 32);
END;
$$;

-- Credit special Honor Points (promotion / season rewards) separately from the 500/day battle cap, atomically & idempotently
CREATE OR REPLACE FUNCTION public.arena_credit_special_honor(
  p_telegram_id bigint,
  p_source text,
  p_amount integer,
  p_ref text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_data jsonb;
  v_existing public.point_currency_ledger%ROWTYPE;
  v_day date := (now() AT TIME ZONE 'UTC')::date;
  v_balance bigint;
BEGIN
  IF p_source NOT IN ('arena_promotion', 'arena_season') THEN
    RAISE EXCEPTION 'INVALID_SPECIAL_HONOR_SOURCE';
  END IF;
  IF COALESCE(p_amount, 0) <= 0 THEN
    RETURN 0;
  END IF;

  SELECT * INTO v_existing
  FROM public.point_currency_ledger
  WHERE telegram_id = p_telegram_id AND currency = 'honor' AND ref = p_ref;
  IF FOUND THEN
    RETURN 0;
  END IF;

  SELECT data INTO v_data FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_data := COALESCE(v_data, '{}'::jsonb);

  v_balance := public.point_balance(v_data, 'honor') + p_amount;
  UPDATE public.game_saves
  SET data = public.point_with_balance(v_data, 'honor', v_balance),
      updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond')
  WHERE telegram_id = p_telegram_id;

  INSERT INTO public.point_currency_ledger(telegram_id, currency, source, delta, balance_after, ref, note, day)
  VALUES (p_telegram_id, 'honor', p_source, p_amount, v_balance, p_ref, 'outside_daily_cap', v_day);

  RETURN p_amount;
END;
$$;

-- Also ensure point_award daily-cap query excludes arena_promotion & arena_season so special rewards never eat the 500/day battle cap!
CREATE OR REPLACE FUNCTION public.point_award(
  p_telegram_id bigint,
  p_currency text,
  p_source text,
  p_amount integer,
  p_ref text,
  p_counterparty bigint DEFAULT NULL::bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_data jsonb;
  v_existing public.point_currency_ledger%ROWTYPE;
  v_day date := (now() AT TIME ZONE 'utc')::date;
  v_source_cap integer;
  v_total integer;
  v_source_total integer;
  v_grant integer;
  v_note text := NULL;
  v_balance bigint;
BEGIN
  IF p_currency NOT IN ('honor','guild') THEN RAISE EXCEPTION 'INVALID_CURRENCY'; END IF;
  IF p_amount < 0 OR p_amount > 500 THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
  v_source_cap := CASE
    WHEN p_currency = 'honor' AND p_source IN ('arena_win','arena_loss') THEN 500
    WHEN p_currency = 'guild' AND p_source = 'checkin' THEN 100
    WHEN p_currency = 'guild' AND p_source = 'mission' THEN 100
    WHEN p_currency = 'guild' AND p_source = 'boss' THEN 150
    WHEN p_currency = 'guild' AND p_source = 'collective' THEN 150
    ELSE NULL END;
  IF v_source_cap IS NULL THEN RAISE EXCEPTION 'INVALID_SOURCE'; END IF;

  SELECT data INTO v_data FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_data := COALESCE(v_data, '{}'::jsonb);

  SELECT * INTO v_existing FROM public.point_currency_ledger
    WHERE telegram_id = p_telegram_id AND currency = p_currency AND ref = p_ref;
  IF FOUND THEN
    RETURN jsonb_build_object('granted', v_existing.delta, 'balance', public.point_balance(v_data, p_currency), 'duplicate', true);
  END IF;

  SELECT COALESCE(sum(delta), 0) INTO v_total FROM public.point_currency_ledger
    WHERE telegram_id = p_telegram_id AND currency = p_currency AND day = v_day AND delta > 0
      AND source NOT IN ('shop', 'arena_promotion', 'arena_season');
  SELECT COALESCE(sum(delta), 0) INTO v_source_total FROM public.point_currency_ledger
    WHERE telegram_id = p_telegram_id AND currency = p_currency AND day = v_day AND delta > 0
      AND (source = p_source OR (p_currency = 'honor' AND source IN ('arena_win','arena_loss')));
  v_grant := GREATEST(0, LEAST(p_amount, v_source_cap - v_source_total, 500 - v_total));

  IF p_currency = 'honor' AND p_counterparty IS NOT NULL AND (
    SELECT count(*) FROM public.point_currency_ledger
    WHERE telegram_id = p_telegram_id AND currency = 'honor' AND day = v_day AND counterparty = p_counterparty AND delta > 0
  ) >= 2 THEN
    v_grant := 0; v_note := 'repeat_opponent';
  END IF;
  IF v_grant = 0 AND v_note IS NULL AND p_amount > 0 THEN v_note := 'daily_cap'; END IF;

  v_balance := public.point_balance(v_data, p_currency) + v_grant;
  IF v_grant > 0 THEN
    UPDATE public.game_saves SET data = public.point_with_balance(v_data, p_currency, v_balance), updated_at = now()
    WHERE telegram_id = p_telegram_id;
  END IF;
  INSERT INTO public.point_currency_ledger(telegram_id, currency, source, delta, balance_after, ref, counterparty, note, day)
  VALUES (p_telegram_id, p_currency, p_source, v_grant, v_balance, p_ref, p_counterparty, v_note, v_day);
  RETURN jsonb_build_object('granted', v_grant, 'balance', v_balance, 'duplicate', false);
END;
$$;

-- 8. Season rollover & finalization RPC (atomic, deterministic Top 50 Supreme, configurable partial reset)
CREATE OR REPLACE FUNCTION public.finalize_arena_season(
  p_actor_id bigint DEFAULT NULL,
  p_force boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_cfg public.arena_league_config%ROWTYPE;
  v_season public.arena_seasons%ROWTYPE;
  v_next_season public.arena_seasons%ROWTYPE;
  v_divine_min integer := 10000;
  v_row record;
  v_rank integer := 0;
  v_divine_rank integer := 0;
  v_league_info jsonb;
  v_league_id text;
  v_division text;
  v_supreme_rank integer;
  v_title text;
  v_league_cfg jsonb;
  v_rew_gold integer;
  v_rew_honor integer;
  v_eligible boolean;
  v_new_rating integer;
  v_new_league_info jsonb;
  v_new_league_id text;
  v_archived_count integer := 0;
BEGIN
  IF p_actor_id IS NOT NULL AND NOT public.is_admin_telegram_user(p_actor_id) THEN
    RAISE EXCEPTION 'ADMIN_FORBIDDEN';
  END IF;

  SELECT * INTO v_cfg FROM public.arena_league_config WHERE id = 'default';
  SELECT * INTO v_season FROM public.arena_seasons WHERE status = 'active' FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.arena_seasons (season_number, name, started_at, ends_at, duration_days, reset_ratio, status)
    VALUES (1, 'Temporada 1', v_now, v_now + make_interval(days => v_cfg.season_duration_days), v_cfg.season_duration_days, v_cfg.season_reset_ratio, 'active')
    RETURNING * INTO v_season;
    RETURN jsonb_build_object('finalized', false, 'activeSeason', to_jsonb(v_season));
  END IF;

  IF NOT p_force AND v_now < v_season.ends_at THEN
    RETURN jsonb_build_object('finalized', false, 'activeSeason', to_jsonb(v_season));
  END IF;

  SELECT COALESCE((elem->>'minRating')::integer, 10000) INTO v_divine_min
  FROM jsonb_array_elements(v_cfg.leagues) elem WHERE elem->>'id' = 'divine' LIMIT 1;

  -- Lock all profiles in deterministic order
  PERFORM 1 FROM public.arena_profiles ORDER BY telegram_id FOR UPDATE;

  FOR v_row IN
    SELECT *
    FROM public.arena_profiles
    ORDER BY rating DESC, wins DESC, defense_power DESC, telegram_id ASC
  LOOP
    v_rank := v_rank + 1;
    v_league_info := public.arena_league_for_rating(v_row.rating, v_cfg.leagues);
    v_league_id := v_league_info->>'leagueId';
    v_division := v_league_info->>'division';
    v_supreme_rank := NULL;
    v_title := NULL;

    IF v_row.rating >= v_divine_min AND v_divine_rank < v_cfg.supreme_top_limit THEN
      v_divine_rank := v_divine_rank + 1;
      v_league_id := 'supreme';
      v_division := NULL;
      v_supreme_rank := v_divine_rank;
      v_title := public.arena_supreme_title_for_rank(v_divine_rank);
    END IF;

    SELECT elem INTO v_league_cfg
    FROM jsonb_array_elements(v_cfg.leagues) elem
    WHERE elem->>'id' = v_league_id LIMIT 1;

    v_eligible := (v_row.season_battles >= v_cfg.min_season_battles);
    v_rew_gold := CASE WHEN v_eligible THEN COALESCE((v_league_cfg->>'seasonGold')::integer, 0) ELSE 0 END;
    v_rew_honor := CASE WHEN v_eligible THEN COALESCE((v_league_cfg->>'seasonHonor')::integer, 0) ELSE 0 END;

    INSERT INTO public.arena_season_results (
      season_id, season_number, telegram_id, final_rank, final_rating,
      final_league, final_division, battles_played, wins, losses,
      supreme_rank, title_key, reward_gold, reward_honor, eligible
    ) VALUES (
      v_season.id, v_season.season_number, v_row.telegram_id, v_rank, v_row.rating,
      v_league_id, v_division, v_row.season_battles, v_row.wins, v_row.losses,
      v_supreme_rank, v_title, v_rew_gold, v_rew_honor, v_eligible
    )
    ON CONFLICT (season_id, telegram_id) DO NOTHING;

    -- Partial rating reset: floor(rating * reset_ratio), never negative
    v_new_rating := GREATEST(0, floor(v_row.rating::numeric * v_cfg.season_reset_ratio)::integer);
    v_new_league_info := public.arena_league_for_rating(v_new_rating, v_cfg.leagues);
    v_new_league_id := v_new_league_info->>'leagueId';

    UPDATE public.arena_profiles
    SET rating = v_new_rating,
        wins = 0,
        losses = 0,
        season_battles = 0,
        season_highest_rating = v_new_rating,
        season_highest_league = v_new_league_id,
        active_title = v_title,
        active_title_season = CASE WHEN v_title IS NOT NULL THEN v_season.season_number ELSE NULL END,
        current_season_number = v_season.season_number + 1,
        updated_at = v_now
    WHERE telegram_id = v_row.telegram_id;

    UPDATE public.game_saves
    SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{arenaPoints}', to_jsonb(v_new_rating), true),
        updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond')
    WHERE telegram_id = v_row.telegram_id;

    INSERT INTO public.arena_rating_history (
      telegram_id, season_number, event_type, rating_before, rating_after, delta,
      league_before, league_after, meta
    ) VALUES (
      v_row.telegram_id, v_season.season_number, 'season_reset',
      v_row.rating, v_new_rating, v_new_rating - v_row.rating,
      v_league_id, v_new_league_id,
      jsonb_build_object('finalRank', v_rank, 'supremeRank', v_supreme_rank, 'titleKey', v_title, 'resetRatio', v_cfg.season_reset_ratio)
    );

    v_archived_count := v_archived_count + 1;
  END LOOP;

  UPDATE public.arena_seasons
  SET status = 'finalized', finalized_at = v_now
  WHERE id = v_season.id;

  INSERT INTO public.arena_seasons (
    season_number, name, started_at, ends_at, duration_days, reset_ratio, status
  ) VALUES (
    v_season.season_number + 1,
    'Temporada ' || (v_season.season_number + 1),
    v_now,
    v_now + make_interval(days => v_cfg.season_duration_days),
    v_cfg.season_duration_days,
    v_cfg.season_reset_ratio,
    'active'
  )
  RETURNING * INTO v_next_season;

  RETURN jsonb_build_object(
    'finalized', true,
    'closedSeason', to_jsonb(v_season),
    'activeSeason', to_jsonb(v_next_season),
    'archivedPlayers', v_archived_count
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.arena_ensure_active_season()
RETURNS public.arena_seasons
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_season public.arena_seasons%ROWTYPE;
BEGIN
  SELECT * INTO v_season FROM public.arena_seasons WHERE status = 'active' LIMIT 1;
  IF NOT FOUND OR now() >= v_season.ends_at THEN
    PERFORM public.finalize_arena_season(NULL, false);
    SELECT * INTO v_season FROM public.arena_seasons WHERE status = 'active' LIMIT 1;
  END IF;
  RETURN v_season;
END;
$$;

-- 9. Atomic Idempotent End-of-Season Reward Claim (Gold + special Honor outside 500/day battle cap)
CREATE OR REPLACE FUNCTION public.claim_arena_season_reward(
  p_telegram_id bigint,
  p_season_id uuid,
  p_request_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_res public.arena_season_results%ROWTYPE;
  v_gold_granted integer := 0;
  v_honor_granted integer := 0;
BEGIN
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN
    RAISE EXCEPTION 'INVALID_REQUEST';
  END IF;

  SELECT * INTO v_res
  FROM public.arena_season_results
  WHERE season_id = p_season_id AND telegram_id = p_telegram_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SEASON_RESULT_NOT_FOUND';
  END IF;

  IF NOT v_res.eligible THEN
    RAISE EXCEPTION 'SEASON_REWARD_NOT_ELIGIBLE';
  END IF;

  IF v_res.claimed_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'alreadyClaimed', true,
      'gold', v_res.reward_gold,
      'honor', v_res.reward_honor,
      'league', v_res.final_league,
      'titleKey', v_res.title_key
    );
  END IF;

  PERFORM 1 FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;

  IF v_res.reward_gold > 0 THEN
    UPDATE public.game_saves
    SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{gold}', to_jsonb(COALESCE((data->>'gold')::bigint, 0) + v_res.reward_gold), true),
        updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond')
    WHERE telegram_id = p_telegram_id;
    v_gold_granted := v_res.reward_gold;
  END IF;

  IF v_res.reward_honor > 0 THEN
    v_honor_granted := public.arena_credit_special_honor(
      p_telegram_id,
      'arena_season',
      v_res.reward_honor,
      'arena_season:' || p_season_id::text
    );
  END IF;

  UPDATE public.arena_season_results
  SET claimed_at = now(), claim_request_id = p_request_id
  WHERE id = v_res.id;

  INSERT INTO public.arena_rating_history (
    telegram_id, season_number, event_type, rating_before, rating_after, delta,
    league_before, league_after, gold_awarded, honor_awarded, meta
  ) VALUES (
    p_telegram_id, v_res.season_number, 'season_reward',
    v_res.final_rating, v_res.final_rating, 0,
    v_res.final_league, v_res.final_league, v_gold_granted, v_honor_granted,
    jsonb_build_object('seasonId', p_season_id, 'titleKey', v_res.title_key)
  );

  RETURN jsonb_build_object(
    'alreadyClaimed', false,
    'gold', v_gold_granted,
    'honor', v_honor_granted,
    'league', v_res.final_league,
    'titleKey', v_res.title_key
  );
END;
$$;

-- 10. Upgraded Atomic Battle Resolution: Elo K=32, automatic promotion/demotion, one-time first-promotion rewards, hard daily repeat-opponent limit, suspicious monitoring
CREATE OR REPLACE FUNCTION public.record_arena_battle(
  p_attacker_id bigint,
  p_defender_id bigint,
  p_attacker_name text,
  p_defender_name text,
  p_attacker_win boolean,
  p_seed bigint,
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
  v_cfg public.arena_league_config%ROWTYPE;
  v_season public.arena_seasons%ROWTYPE;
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
  v_divine_min integer := 10000;
  v_before_info jsonb;
  v_after_info jsonb;
  v_def_before_info jsonb;
  v_def_after_info jsonb;
  v_league_before text;
  v_league_after text;
  v_div_before text;
  v_div_after text;
  v_def_league_before text;
  v_def_league_after text;
  v_higher_divine integer := 0;
  v_promoted boolean := false;
  v_demoted boolean := false;
  v_promo_gold_total integer := 0;
  v_promo_honor_total integer := 0;
  v_promo_title text := NULL;
  v_promo_league_id text := NULL;
  v_tier jsonb;
  v_tier_id text;
  v_tier_order integer;
  v_inserted_claim text;
  v_tier_gold integer;
  v_tier_honor integer;
  v_tier_title text;
  v_mutual_today integer := 0;
BEGIN
  IF p_attacker_id = p_defender_id THEN RAISE EXCEPTION 'SAME_PLAYER'; END IF;
  IF p_seed < 1 OR p_seed > 2147483647 THEN RAISE EXCEPTION 'INVALID_SEED'; END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF length(p_attacker_name) < 1 OR length(p_attacker_name) > 64 OR length(p_defender_name) < 1 OR length(p_defender_name) > 64 THEN
    RAISE EXCEPTION 'INVALID_PLAYER_NAME';
  END IF;

  v_season := public.arena_ensure_active_season();
  SELECT * INTO v_cfg FROM public.arena_league_config WHERE id = 'default';
  SELECT COALESCE((elem->>'minRating')::integer, 10000) INTO v_divine_min
  FROM jsonb_array_elements(v_cfg.leagues) elem WHERE elem->>'id' = 'divine' LIMIT 1;

  PERFORM 1 FROM public.game_saves WHERE telegram_id IN (p_attacker_id, p_defender_id) ORDER BY telegram_id FOR UPDATE;
  PERFORM 1 FROM public.arena_profiles WHERE telegram_id IN (p_attacker_id, p_defender_id) ORDER BY telegram_id FOR UPDATE;
  SELECT * INTO v_attacker FROM public.arena_profiles WHERE telegram_id = p_attacker_id;
  SELECT * INTO v_defender FROM public.arena_profiles WHERE telegram_id = p_defender_id;
  IF v_attacker.telegram_id IS NULL THEN RAISE EXCEPTION 'ATTACKER_NOT_FOUND'; END IF;
  IF v_defender.telegram_id IS NULL THEN RAISE EXCEPTION 'OPPONENT_NOT_FOUND'; END IF;

  -- Idempotency check
  SELECT * INTO v_existing FROM public.arena_battles WHERE attacker_id = p_attacker_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_existing.defender_id <> p_defender_id OR v_existing.seed <> p_seed OR v_existing.attacker_win <> p_attacker_win THEN
      RAISE EXCEPTION 'REQUEST_CONFLICT';
    END IF;
    v_after_info := public.arena_league_for_rating(v_existing.attacker_rating, v_cfg.leagues);
    RETURN jsonb_build_object(
      'attackerRating', v_existing.attacker_rating,
      'defenderRating', v_existing.defender_rating,
      'delta', v_existing.rating_delta,
      'gold', CASE WHEN v_existing.attacker_win THEN 20000 ELSE 2000 END,
      'leagueBefore', v_after_info->>'leagueId',
      'leagueAfter', v_after_info->>'leagueId',
      'divisionBefore', v_after_info->>'division',
      'divisionAfter', v_after_info->>'division',
      'promoted', false,
      'demoted', false,
      'promotionReward', NULL,
      'seasonNumber', v_season.season_number,
      'repeatCapped', false,
      'attempts', public.get_arena_attempt_status(p_attacker_id)
    );
  END IF;

  -- Hard daily repeat-opponent limit (default 2 ranked attacks vs same opponent per UTC day)
  SELECT count(*)::integer INTO v_same_opponent_today
  FROM public.arena_battles
  WHERE attacker_id = p_attacker_id
    AND defender_id = p_defender_id
    AND (created_at AT TIME ZONE 'UTC')::date = v_day;

  IF v_same_opponent_today >= v_cfg.max_repeat_opponent_daily THEN
    RAISE EXCEPTION 'ARENA_REPEAT_LIMIT';
  END IF;

  -- Anti-manipulation check: mutual trading between same pair within 24h
  SELECT count(*)::integer INTO v_mutual_today
  FROM public.arena_battles
  WHERE ((attacker_id = p_attacker_id AND defender_id = p_defender_id)
      OR (attacker_id = p_defender_id AND defender_id = p_attacker_id))
    AND (created_at AT TIME ZONE 'UTC')::date = v_day;

  IF v_mutual_today >= v_cfg.max_repeat_opponent_daily * 2 THEN
    INSERT INTO public.economy_suspicious_flags (telegram_id, reason, severity, status, details)
    VALUES (
      p_attacker_id,
      'arena_mutual_match_pattern',
      'medium',
      'open',
      jsonb_build_object('opponentId', p_defender_id, 'mutualCountToday', v_mutual_today + 1, 'season', v_season.season_number)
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

  -- Real Elo K calculation (no VIP multiplier!)
  v_delta := public.arena_elo_delta(v_attacker.rating, v_defender.rating, p_attacker_win, v_cfg.elo_k);
  v_gold := CASE WHEN p_attacker_win THEN 20000 ELSE 2000 END;
  v_attacker_rating := GREATEST(0, v_attacker.rating + v_delta);
  v_defender_rating := GREATEST(0, v_defender.rating - v_delta);

  -- League before & after
  v_before_info := public.arena_league_for_rating(v_attacker.rating, v_cfg.leagues);
  v_after_info := public.arena_league_for_rating(v_attacker_rating, v_cfg.leagues);
  v_league_before := v_before_info->>'leagueId';
  v_div_before := v_before_info->>'division';
  v_league_after := v_after_info->>'leagueId';
  v_div_after := v_after_info->>'division';

  v_def_before_info := public.arena_league_for_rating(v_defender.rating, v_cfg.leagues);
  v_def_after_info := public.arena_league_for_rating(v_defender_rating, v_cfg.leagues);
  v_def_league_before := v_def_before_info->>'leagueId';
  v_def_league_after := v_def_after_info->>'leagueId';

  -- Check live Supreme Top 50 eligibility when attacker reaches Divine threshold
  IF v_attacker_rating >= v_divine_min THEN
    SELECT count(*)::integer INTO v_higher_divine
    FROM public.arena_profiles
    WHERE telegram_id <> p_attacker_id
      AND rating >= v_divine_min
      AND (
        rating > v_attacker_rating
        OR (rating = v_attacker_rating AND wins > (v_attacker.wins + CASE WHEN p_attacker_win THEN 1 ELSE 0 END))
        OR (rating = v_attacker_rating AND wins = (v_attacker.wins + CASE WHEN p_attacker_win THEN 1 ELSE 0 END) AND defense_power > v_attacker.defense_power)
        OR (rating = v_attacker_rating AND wins = (v_attacker.wins + CASE WHEN p_attacker_win THEN 1 ELSE 0 END) AND defense_power = v_attacker.defense_power AND telegram_id < p_attacker_id)
      );
    IF v_higher_divine < v_cfg.supreme_top_limit THEN
      v_league_after := 'supreme';
      v_div_after := NULL;
    END IF;
  END IF;

  v_promoted := (public.arena_league_order(v_league_after) > public.arena_league_order(v_league_before))
             OR (v_league_after = v_league_before AND v_div_before IS NOT NULL AND v_div_after IS NOT NULL
                 AND ((v_div_before = 'III' AND v_div_after IN ('II', 'I')) OR (v_div_before = 'II' AND v_div_after = 'I')));
  v_demoted := (public.arena_league_order(v_league_after) < public.arena_league_order(v_league_before))
            OR (v_league_after = v_league_before AND v_div_before IS NOT NULL AND v_div_after IS NOT NULL
                AND ((v_div_before = 'I' AND v_div_after IN ('II', 'III')) OR (v_div_before = 'II' AND v_div_after = 'III')));

  -- First-time promotion rewards for every newly reached league up to v_league_after (one-time per account, no Diamonds!)
  IF public.arena_league_order(v_league_after) > 0 THEN
    FOR v_tier IN
      SELECT value FROM jsonb_array_elements(v_cfg.leagues) AS value
      ORDER BY (value->>'order')::integer ASC
    LOOP
      v_tier_id := v_tier->>'id';
      v_tier_order := COALESCE((v_tier->>'order')::integer, 0);
      IF v_tier_order >= 1 AND v_tier_order <= public.arena_league_order(v_league_after) THEN
        v_tier_gold := COALESCE((v_tier->>'promoGold')::integer, 0);
        v_tier_honor := COALESCE((v_tier->>'promoHonor')::integer, 0);
        v_tier_title := NULLIF(v_tier->>'promoTitle', '');

        INSERT INTO public.arena_promotion_claims (telegram_id, league_id, gold_awarded, honor_awarded, title_key, season_number)
        VALUES (p_attacker_id, v_tier_id, v_tier_gold, v_tier_honor, v_tier_title, v_season.season_number)
        ON CONFLICT (telegram_id, league_id) DO NOTHING
        RETURNING league_id INTO v_inserted_claim;

        IF v_inserted_claim IS NOT NULL THEN
          v_promo_gold_total := v_promo_gold_total + v_tier_gold;
          IF v_tier_honor > 0 THEN
            v_promo_honor_total := v_promo_honor_total + public.arena_credit_special_honor(
              p_attacker_id,
              'arena_promotion',
              v_tier_honor,
              'arena_promo:' || v_tier_id
            );
          END IF;
          v_promo_league_id := v_tier_id;
          IF v_tier_title IS NOT NULL THEN
            v_promo_title := v_tier_title;
          END IF;
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- Update attacker profile
  UPDATE public.arena_profiles SET
    rating = v_attacker_rating,
    wins = wins + CASE WHEN p_attacker_win THEN 1 ELSE 0 END,
    losses = losses + CASE WHEN p_attacker_win THEN 0 ELSE 1 END,
    season_battles = season_battles + 1,
    highest_rating = GREATEST(highest_rating, v_attacker_rating),
    highest_league = CASE
      WHEN public.arena_league_order(v_league_after) > public.arena_league_order(highest_league) THEN v_league_after
      ELSE highest_league
    END,
    season_highest_rating = GREATEST(season_highest_rating, v_attacker_rating),
    season_highest_league = CASE
      WHEN public.arena_league_order(v_league_after) > public.arena_league_order(season_highest_league) THEN v_league_after
      ELSE season_highest_league
    END,
    current_season_number = v_season.season_number,
    player_name = p_attacker_name,
    updated_at = v_now
  WHERE telegram_id = p_attacker_id;

  -- Update defender profile
  UPDATE public.arena_profiles SET
    rating = v_defender_rating,
    wins = wins + CASE WHEN p_attacker_win THEN 0 ELSE 1 END,
    losses = losses + CASE WHEN p_attacker_win THEN 1 ELSE 0 END,
    highest_rating = GREATEST(highest_rating, v_defender_rating),
    highest_league = CASE
      WHEN public.arena_league_order(v_def_league_after) > public.arena_league_order(highest_league) THEN v_def_league_after
      ELSE highest_league
    END,
    season_highest_rating = GREATEST(season_highest_rating, v_defender_rating),
    season_highest_league = CASE
      WHEN public.arena_league_order(v_def_league_after) > public.arena_league_order(season_highest_league) THEN v_def_league_after
      ELSE season_highest_league
    END,
    updated_at = v_now
  WHERE telegram_id = p_defender_id;

  -- Insert battle record
  INSERT INTO public.arena_battles(
    attacker_id, defender_id, attacker_name, defender_name, attacker_win,
    rating_delta, attacker_rating, defender_rating, seed, request_id
  ) VALUES (
    p_attacker_id, p_defender_id, p_attacker_name, p_defender_name, p_attacker_win,
    v_delta, v_attacker_rating, v_defender_rating, p_seed, p_request_id
  );

  -- Auditable rating & promotion history
  INSERT INTO public.arena_rating_history (
    telegram_id, season_number, event_type, rating_before, rating_after, delta,
    league_before, league_after, gold_awarded, honor_awarded, meta
  ) VALUES (
    p_attacker_id,
    v_season.season_number,
    CASE WHEN v_promo_league_id IS NOT NULL THEN 'promotion' WHEN v_demoted THEN 'demotion' ELSE 'battle' END,
    v_attacker.rating, v_attacker_rating, v_delta,
    v_league_before, v_league_after, v_gold + v_promo_gold_total, v_promo_honor_total,
    jsonb_build_object('opponentId', p_defender_id, 'win', p_attacker_win, 'requestId', p_request_id, 'promoLeague', v_promo_league_id)
  );

  INSERT INTO public.arena_rating_history (
    telegram_id, season_number, event_type, rating_before, rating_after, delta,
    league_before, league_after, meta
  ) VALUES (
    p_defender_id, v_season.season_number, 'battle',
    v_defender.rating, v_defender_rating, v_defender_rating - v_defender.rating,
    v_def_league_before, v_def_league_after,
    jsonb_build_object('opponentId', p_attacker_id, 'win', NOT p_attacker_win, 'defense', true, 'requestId', p_request_id)
  );

  -- Update game_saves Gold (battle + one-time promo gold), arenaPoints, battle counter
  UPDATE public.game_saves SET data = jsonb_set(
    jsonb_set(
      jsonb_set(COALESCE(data, '{}'::jsonb), '{gold}', to_jsonb(COALESCE((data->>'gold')::bigint, 0) + v_gold + v_promo_gold_total), true),
      '{arenaPoints}', to_jsonb(v_attacker_rating), true
    ),
    '{stats,battles}', to_jsonb(COALESCE((data->'stats'->>'battles')::integer, 0) + 1), true
  ), updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond')
  WHERE telegram_id = p_attacker_id;

  UPDATE public.game_saves SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{arenaPoints}', to_jsonb(v_defender_rating), true),
    updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond')
  WHERE telegram_id = p_defender_id;

  RETURN jsonb_build_object(
    'attackerRating', v_attacker_rating,
    'defenderRating', v_defender_rating,
    'delta', v_delta,
    'gold', v_gold,
    'leagueBefore', v_league_before,
    'leagueAfter', v_league_after,
    'divisionBefore', v_div_before,
    'divisionAfter', v_div_after,
    'promoted', v_promoted,
    'demoted', v_demoted,
    'promotionReward', CASE WHEN v_promo_league_id IS NOT NULL THEN jsonb_build_object(
      'leagueId', v_promo_league_id,
      'gold', v_promo_gold_total,
      'honor', v_promo_honor_total,
      'titleKey', v_promo_title
    ) ELSE NULL END,
    'seasonNumber', v_season.season_number,
    'sameOpponentToday', v_same_opponent_today + 1,
    'repeatCapped', false,
    'attempts', public.get_arena_attempt_status(p_attacker_id)
  );
END;
$$;

-- 11. Admin RPCs for Arena Leagues management & telemetry
CREATE OR REPLACE FUNCTION public.admin_update_arena_config(
  p_actor_id bigint,
  p_patch jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.arena_league_config%ROWTYPE;
  v_before jsonb;
BEGIN
  IF NOT public.is_admin_telegram_user(p_actor_id) THEN
    RAISE EXCEPTION 'ADMIN_FORBIDDEN';
  END IF;

  SELECT * INTO v_cfg FROM public.arena_league_config WHERE id = 'default' FOR UPDATE;
  v_before := to_jsonb(v_cfg);

  UPDATE public.arena_league_config SET
    elo_k = GREATEST(4, LEAST(128, COALESCE((p_patch->>'elo_k')::integer, elo_k))),
    season_duration_days = GREATEST(1, LEAST(90, COALESCE((p_patch->>'season_duration_days')::integer, season_duration_days))),
    season_reset_ratio = GREATEST(0, LEAST(1, COALESCE((p_patch->>'season_reset_ratio')::numeric, season_reset_ratio))),
    min_season_battles = GREATEST(0, LEAST(500, COALESCE((p_patch->>'min_season_battles')::integer, min_season_battles))),
    max_repeat_opponent_daily = GREATEST(1, LEAST(20, COALESCE((p_patch->>'max_repeat_opponent_daily')::integer, max_repeat_opponent_daily))),
    supreme_top_limit = GREATEST(1, LEAST(500, COALESCE((p_patch->>'supreme_top_limit')::integer, supreme_top_limit))),
    leagues = COALESCE(p_patch->'leagues', leagues),
    updated_at = now(),
    updated_by = p_actor_id
  WHERE id = 'default'
  RETURNING * INTO v_cfg;

  -- If active season duration adjustment was requested, update active season ends_at proportionally
  IF p_patch ? 'apply_duration_to_active_season' AND (p_patch->>'apply_duration_to_active_season')::boolean = true THEN
    UPDATE public.arena_seasons
    SET duration_days = v_cfg.season_duration_days,
        ends_at = started_at + make_interval(days => v_cfg.season_duration_days)
    WHERE status = 'active';
  END IF;

  INSERT INTO public.vip_audit_logs (actor_telegram_id, action, before_data, after_data, note)
  VALUES (p_actor_id, 'arena_config_update', v_before, to_jsonb(v_cfg), 'Arena competitive config updated');

  RETURN to_jsonb(v_cfg);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_arena_metrics(p_actor_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.arena_league_config%ROWTYPE;
  v_season public.arena_seasons%ROWTYPE;
  v_total_players integer;
  v_battles_24h integer;
  v_battles_season integer;
  v_promo_gold bigint;
  v_promo_honor bigint;
  v_season_gold bigint;
  v_season_honor bigint;
  v_league_dist jsonb;
  v_recent_history jsonb;
  v_vip_stats jsonb;
BEGIN
  IF NOT public.is_admin_telegram_user(p_actor_id) THEN
    RAISE EXCEPTION 'ADMIN_FORBIDDEN';
  END IF;

  v_season := public.arena_ensure_active_season();
  SELECT * INTO v_cfg FROM public.arena_league_config WHERE id = 'default';

  SELECT count(*)::integer INTO v_total_players FROM public.arena_profiles;
  SELECT count(*)::integer INTO v_battles_24h FROM public.arena_battles WHERE created_at >= now() - interval '24 hours';
  SELECT count(*)::integer INTO v_battles_season FROM public.arena_battles WHERE created_at >= v_season.started_at;

  SELECT COALESCE(sum(gold_awarded), 0), COALESCE(sum(honor_awarded), 0)
  INTO v_promo_gold, v_promo_honor
  FROM public.arena_promotion_claims;

  SELECT COALESCE(sum(reward_gold), 0), COALESCE(sum(reward_honor), 0)
  INTO v_season_gold, v_season_honor
  FROM public.arena_season_results
  WHERE claimed_at IS NOT NULL;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('leagueId', lid, 'count', cnt) ORDER BY public.arena_league_order(lid)), '[]'::jsonb)
  INTO v_league_dist
  FROM (
    SELECT (public.arena_league_for_rating(rating, v_cfg.leagues)->>'leagueId') AS lid, count(*)::integer AS cnt
    FROM public.arena_profiles
    GROUP BY 1
  ) t;

  SELECT COALESCE(jsonb_agg(to_jsonb(h) ORDER BY h.created_at DESC), '[]'::jsonb)
  INTO v_recent_history
  FROM (
    SELECT id, telegram_id, season_number, event_type, rating_before, rating_after, delta, league_before, league_after, gold_awarded, honor_awarded, created_at
    FROM public.arena_rating_history
    ORDER BY created_at DESC
    LIMIT 25
  ) h;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('vip', vip, 'players', players, 'avgRating', avg_rating, 'avgBattles', avg_battles) ORDER BY vip), '[]'::jsonb)
  INTO v_vip_stats
  FROM (
    SELECT
      GREATEST(0, LEAST(15, COALESCE((gs.data->>'vip')::integer, 0))) AS vip,
      count(*)::integer AS players,
      round(avg(ap.rating))::integer AS avg_rating,
      round(avg(ap.season_battles))::integer AS avg_battles
    FROM public.arena_profiles ap
    JOIN public.game_saves gs ON gs.telegram_id = ap.telegram_id
    GROUP BY 1
  ) v;

  RETURN jsonb_build_object(
    'config', to_jsonb(v_cfg),
    'activeSeason', to_jsonb(v_season),
    'totalPlayers', v_total_players,
    'battles24h', v_battles_24h,
    'battlesSeason', v_battles_season,
    'promoGoldTotal', v_promo_gold,
    'promoHonorTotal', v_promo_honor,
    'seasonGoldTotal', v_season_gold,
    'seasonHonorTotal', v_season_honor,
    'leagueDistribution', v_league_dist,
    'vipMonitoring', v_vip_stats,
    'recentHistory', v_recent_history
  );
END;
$$;

-- Restrict execute permissions strictly to service_role
REVOKE ALL ON FUNCTION public.arena_league_order(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_league_order(text) TO service_role;

REVOKE ALL ON FUNCTION public.arena_supreme_title_for_rank(integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_supreme_title_for_rank(integer) TO service_role;

REVOKE ALL ON FUNCTION public.arena_league_for_rating(integer, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_league_for_rating(integer, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.arena_elo_delta(integer, integer, boolean, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_elo_delta(integer, integer, boolean, integer) TO service_role;

REVOKE ALL ON FUNCTION public.arena_rating_delta(integer, integer, boolean, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_rating_delta(integer, integer, boolean, integer) TO service_role;

REVOKE ALL ON FUNCTION public.arena_credit_special_honor(bigint, text, integer, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_credit_special_honor(bigint, text, integer, text) TO service_role;

REVOKE ALL ON FUNCTION public.point_award(bigint, text, text, integer, text, bigint) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.point_award(bigint, text, text, integer, text, bigint) TO service_role;

REVOKE ALL ON FUNCTION public.finalize_arena_season(bigint, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_arena_season(bigint, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.arena_ensure_active_season() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arena_ensure_active_season() TO service_role;

REVOKE ALL ON FUNCTION public.claim_arena_season_reward(bigint, uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_arena_season_reward(bigint, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_arena_battle(bigint, bigint, text, text, boolean, bigint, text) TO service_role;

REVOKE ALL ON FUNCTION public.admin_update_arena_config(bigint, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_arena_config(bigint, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.admin_get_arena_metrics(bigint) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_arena_metrics(bigint) TO service_role;
