CREATE TABLE public.vip_exp_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  source text NOT NULL,
  request_id text NOT NULL,
  diamonds_spent bigint NOT NULL,
  vip_exp_delta bigint NOT NULL,
  vip_exp_after bigint NOT NULL,
  vip_level_after integer NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (telegram_id, source, request_id)
);

CREATE INDEX vip_exp_ledger_user_idx ON public.vip_exp_ledger(telegram_id, created_at DESC);

CREATE TABLE public.vip_gift_claims (
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  vip_level integer NOT NULL CHECK (vip_level >= 1 AND vip_level <= 15),
  rewards jsonb NOT NULL DEFAULT '{}'::jsonb,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (telegram_id, vip_level)
);

CREATE TABLE public.vip_config (
  id text PRIMARY KEY DEFAULT 'default',
  levels jsonb NOT NULL,
  eligible_sources text[] NOT NULL DEFAULT ARRAY['direct_purchase','market_purchase','heroic_summon','fortune','shop_buy'],
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by bigint
);

CREATE TABLE public.vip_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_telegram_id bigint NOT NULL,
  action text NOT NULL,
  before_data jsonb,
  after_data jsonb,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.vip_exp_ledger, public.vip_gift_claims, public.vip_config, public.vip_audit_logs TO service_role;

ALTER TABLE public.vip_exp_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vip_gift_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vip_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vip_audit_logs ENABLE ROW LEVEL SECURITY;

INSERT INTO public.vip_config (id, levels)
VALUES (
  'default',
  '[
    {"level":1,"requiredExp":30000,"afkGoldPct":5,"afkExpPct":5,"afkCapHours":13,"extraDungeonAttempts":0,"gift":{"gold":100000,"exp":10000,"energy":60,"heroId":"bc-noelle","shards":15,"gearId":"sword-r-1"}},
    {"level":2,"requiredExp":60000,"afkGoldPct":10,"afkExpPct":8,"afkCapHours":14,"extraDungeonAttempts":0,"gift":{"gold":180000,"exp":20000,"energy":90,"heroId":"bc-magna","shards":25,"gearId":"armor-r-1"}},
    {"level":3,"requiredExp":100000,"afkGoldPct":15,"afkExpPct":12,"afkCapHours":15,"extraDungeonAttempts":1,"gift":{"gold":300000,"exp":35000,"energy":120,"heroId":"bc-luck","shards":30,"gearId":"boots-sr-1"}},
    {"level":4,"requiredExp":150000,"afkGoldPct":20,"afkExpPct":16,"afkCapHours":16,"extraDungeonAttempts":1,"gift":{"gold":450000,"exp":55000,"energy":150,"heroId":"clover-11","shards":20,"gearId":"staff-sr-1"}},
    {"level":5,"requiredExp":220000,"afkGoldPct":25,"afkExpPct":20,"afkCapHours":17,"extraDungeonAttempts":1,"gift":{"gold":650000,"exp":80000,"energy":180,"heroId":"clover-12","shards":25,"gearId":"amulet-sr-1"}},
    {"level":6,"requiredExp":320000,"afkGoldPct":30,"afkExpPct":25,"afkCapHours":18,"extraDungeonAttempts":2,"gift":{"gold":900000,"exp":120000,"energy":200,"heroId":"clover-13","shards":30,"gearId":"sword-ssr-1"}},
    {"level":7,"requiredExp":450000,"afkGoldPct":35,"afkExpPct":30,"afkCapHours":19,"extraDungeonAttempts":2,"gift":{"gold":1250000,"exp":170000,"energy":220,"heroId":"bc-yami","shards":25,"gearId":"armor-ssr-1"}},
    {"level":8,"requiredExp":600000,"afkGoldPct":40,"afkExpPct":35,"afkCapHours":20,"extraDungeonAttempts":2,"gift":{"gold":1700000,"exp":230000,"energy":240,"heroId":"db-android-18","shards":30,"gearId":"boots-ssr-1"}},
    {"level":9,"requiredExp":800000,"afkGoldPct":50,"afkExpPct":40,"afkCapHours":21,"extraDungeonAttempts":3,"gift":{"gold":2300000,"exp":310000,"energy":240,"heroId":"db-vegeta","shards":35,"gearId":"staff-ssr-1"}},
    {"level":10,"requiredExp":1100000,"afkGoldPct":60,"afkExpPct":45,"afkCapHours":22,"extraDungeonAttempts":3,"gift":{"gold":3100000,"exp":420000,"energy":240,"heroId":"db-goku","shards":40,"gearId":"sword-ur-1"}},
    {"level":11,"requiredExp":1500000,"afkGoldPct":70,"afkExpPct":50,"afkCapHours":24,"extraDungeonAttempts":3,"gift":{"gold":4200000,"exp":560000,"energy":240,"heroId":"db-majin-boo","shards":45,"gearId":"armor-ur-1"}},
    {"level":12,"requiredExp":2000000,"afkGoldPct":80,"afkExpPct":60,"afkCapHours":26,"extraDungeonAttempts":4,"gift":{"gold":5600000,"exp":750000,"energy":240,"heroId":"db-bardock","shards":50,"gearId":"amulet-ur-1"}},
    {"level":13,"requiredExp":2700000,"afkGoldPct":90,"afkExpPct":70,"afkCapHours":28,"extraDungeonAttempts":4,"gift":{"gold":7500000,"exp":1000000,"energy":240,"heroId":"bc-yuno","shards":40,"gearId":"sword-lr-1"}},
    {"level":14,"requiredExp":3500000,"afkGoldPct":100,"afkExpPct":85,"afkCapHours":30,"extraDungeonAttempts":4,"gift":{"gold":10000000,"exp":1400000,"energy":240,"heroId":"bc-asta","shards":50,"gearId":"armor-lr-1"}},
    {"level":15,"requiredExp":5000000,"afkGoldPct":120,"afkExpPct":100,"afkCapHours":36,"extraDungeonAttempts":5,"gift":{"gold":15000000,"exp":2000000,"energy":240,"heroId":"db-vegetto","shards":60,"gearId":"amulet-lr-1"}}
  ]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.vip_required_exp(p_level integer)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (
      SELECT (entry->>'requiredExp')::bigint
      FROM public.vip_config c, jsonb_array_elements(c.levels) AS entry
      WHERE c.id = 'default' AND (entry->>'level')::integer = p_level
      LIMIT 1
    ),
    CASE p_level
      WHEN 1 THEN 30000 WHEN 2 THEN 60000 WHEN 3 THEN 100000
      WHEN 4 THEN 150000 WHEN 5 THEN 220000 WHEN 6 THEN 320000
      WHEN 7 THEN 450000 WHEN 8 THEN 600000 WHEN 9 THEN 800000
      WHEN 10 THEN 1100000 WHEN 11 THEN 1500000 WHEN 12 THEN 2000000
      WHEN 13 THEN 2700000 WHEN 14 THEN 3500000 WHEN 15 THEN 5000000
      ELSE 0
    END
  );
$$;

CREATE OR REPLACE FUNCTION public.vip_level_for_exp(p_exp bigint)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (
      SELECT MAX((entry->>'level')::integer)
      FROM public.vip_config c, jsonb_array_elements(c.levels) AS entry
      WHERE c.id = 'default' AND p_exp >= (entry->>'requiredExp')::bigint
    ),
    0
  );
$$;

CREATE OR REPLACE FUNCTION public.vip_extra_dungeon_attempts(p_vip integer)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_vip <= 0 THEN 0
    ELSE COALESCE(
      (
        SELECT (entry->>'extraDungeonAttempts')::integer
        FROM public.vip_config c, jsonb_array_elements(c.levels) AS entry
        WHERE c.id = 'default' AND (entry->>'level')::integer = LEAST(p_vip, 15)
        LIMIT 1
      ),
      0
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.vip_direct_purchase(
  p_telegram_id bigint,
  p_target_level integer,
  p_request_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_save jsonb;
  v_cur_exp bigint;
  v_req_exp bigint;
  v_cost bigint;
  v_diamonds bigint;
  v_new_vip integer;
BEGIN
  IF p_target_level < 1 OR p_target_level > 15 THEN
    RAISE EXCEPTION 'INVALID_VIP_LEVEL';
  END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN
    RAISE EXCEPTION 'INVALID_REQUEST';
  END IF;

  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);

  IF EXISTS (
    SELECT 1 FROM public.vip_exp_ledger
    WHERE telegram_id = p_telegram_id AND source = 'direct_purchase' AND request_id = p_request_id
  ) THEN
    RETURN v_save;
  END IF;

  v_cur_exp := GREATEST(0, COALESCE((v_save->>'vipExp')::bigint, 0));
  v_req_exp := public.vip_required_exp(p_target_level);
  IF v_req_exp <= 0 THEN RAISE EXCEPTION 'INVALID_VIP_LEVEL'; END IF;
  IF v_cur_exp >= v_req_exp THEN RAISE EXCEPTION 'VIP_ALREADY_UNLOCKED'; END IF;

  v_cost := v_req_exp - v_cur_exp;
  v_diamonds := GREATEST(0, COALESCE((v_save->>'diamonds')::bigint, 0));
  IF v_diamonds < v_cost THEN RAISE EXCEPTION 'INSUFFICIENT_DIAMONDS'; END IF;

  v_new_vip := GREATEST(COALESCE((v_save->>'vip')::integer, 0), public.vip_level_for_exp(v_req_exp));

  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(v_diamonds - v_cost), true);
  v_save := jsonb_set(v_save, '{vipExp}', to_jsonb(v_req_exp), true);
  v_save := jsonb_set(v_save, '{vip}', to_jsonb(v_new_vip), true);

  INSERT INTO public.vip_exp_ledger (
    telegram_id, source, request_id, diamonds_spent, vip_exp_delta, vip_exp_after, vip_level_after, meta
  ) VALUES (
    p_telegram_id, 'direct_purchase', p_request_id, v_cost, v_cost, v_req_exp, v_new_vip,
    jsonb_build_object('targetLevel', p_target_level, 'previousExp', v_cur_exp)
  );

  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  RETURN v_save;
END;
$$;

CREATE OR REPLACE FUNCTION public.vip_claim_gift(
  p_telegram_id bigint,
  p_vip_level integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_save jsonb;
  v_vip integer;
  v_gift jsonb;
  v_gold bigint;
  v_exp bigint;
  v_energy integer;
  v_hero_id text;
  v_shards integer;
  v_gear_id text;
  v_cur_shards jsonb;
  v_cur_gear jsonb;
  v_claimed jsonb;
  v_owned jsonb;
BEGIN
  IF p_vip_level < 1 OR p_vip_level > 15 THEN
    RAISE EXCEPTION 'INVALID_VIP_LEVEL';
  END IF;

  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);

  v_vip := GREATEST(
    COALESCE((v_save->>'vip')::integer, 0),
    public.vip_level_for_exp(GREATEST(0, COALESCE((v_save->>'vipExp')::bigint, 0)))
  );
  IF v_vip < p_vip_level THEN RAISE EXCEPTION 'VIP_LEVEL_REQUIRED'; END IF;

  SELECT entry->'gift' INTO v_gift
  FROM public.vip_config c, jsonb_array_elements(c.levels) AS entry
  WHERE c.id = 'default' AND (entry->>'level')::integer = p_vip_level
  LIMIT 1;
  IF v_gift IS NULL THEN RAISE EXCEPTION 'INVALID_VIP_LEVEL'; END IF;

  v_claimed := COALESCE(v_save->'vipClaimedGifts', '[]'::jsonb);
  IF v_claimed @> to_jsonb(ARRAY[p_vip_level]) THEN
    RAISE EXCEPTION 'VIP_GIFT_ALREADY_CLAIMED';
  END IF;

  BEGIN
    INSERT INTO public.vip_gift_claims (telegram_id, vip_level, rewards)
    VALUES (p_telegram_id, p_vip_level, v_gift);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'VIP_GIFT_ALREADY_CLAIMED';
  END;

  v_gold := GREATEST(0, COALESCE((v_gift->>'gold')::bigint, 0));
  v_exp := GREATEST(0, COALESCE((v_gift->>'exp')::bigint, 0));
  v_energy := GREATEST(0, COALESCE((v_gift->>'energy')::integer, 0));
  v_hero_id := NULLIF(COALESCE(v_gift->>'heroId', ''), '');
  v_shards := GREATEST(0, COALESCE((v_gift->>'shards')::integer, 0));
  v_gear_id := NULLIF(COALESCE(v_gift->>'gearId', ''), '');

  IF v_gold > 0 THEN
    v_save := jsonb_set(v_save, '{gold}', to_jsonb(COALESCE((v_save->>'gold')::bigint, 0) + v_gold), true);
  END IF;
  IF v_exp > 0 THEN
    v_save := jsonb_set(v_save, '{exp}', to_jsonb(COALESCE((v_save->>'exp')::bigint, 0) + v_exp), true);
  END IF;
  IF v_energy > 0 THEN
    v_save := jsonb_set(v_save, '{energy}', to_jsonb(COALESCE((v_save->>'energy')::integer, 0) + v_energy), true);
  END IF;
  IF v_hero_id IS NOT NULL AND v_shards > 0 THEN
    v_cur_shards := COALESCE(v_save->'shards', '{}'::jsonb);
    v_cur_shards := jsonb_set(v_cur_shards, ARRAY[v_hero_id], to_jsonb(COALESCE((v_cur_shards->>v_hero_id)::integer, 0) + v_shards), true);
    v_save := jsonb_set(v_save, '{shards}', v_cur_shards, true);
    IF COALESCE(v_save->>'heroOwnership', 'legacy') = 'earned' THEN
      v_owned := COALESCE(v_save->'ownedHeroIds', '[]'::jsonb);
      IF NOT (v_owned @> to_jsonb(ARRAY[v_hero_id])) THEN
        v_save := jsonb_set(v_save, '{ownedHeroIds}', v_owned || to_jsonb(v_hero_id), true);
      END IF;
    END IF;
  END IF;
  IF v_gear_id IS NOT NULL THEN
    v_cur_gear := COALESCE(v_save->'gearInv', '{}'::jsonb);
    v_cur_gear := jsonb_set(v_cur_gear, ARRAY[v_gear_id], to_jsonb(COALESCE((v_cur_gear->>v_gear_id)::integer, 0) + 1), true);
    v_save := jsonb_set(v_save, '{gearInv}', v_cur_gear, true);
  END IF;

  v_save := jsonb_set(
    v_save,
    '{vipClaimedGifts}',
    (
      SELECT COALESCE(jsonb_agg(val ORDER BY val), '[]'::jsonb)
      FROM (
        SELECT DISTINCT (elem)::integer AS val
        FROM jsonb_array_elements_text(v_claimed || to_jsonb(p_vip_level)) AS elem
      ) s
    ),
    true
  );

  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  RETURN v_save;
END;
$$;

CREATE OR REPLACE FUNCTION public.purchase_market_offer(
  p_telegram_id bigint,
  p_offer_id text,
  p_quantity integer,
  p_request_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_save jsonb;
  v_existing jsonb;
  v_history jsonb;
  v_cost integer;
  v_gold integer := 0;
  v_energy integer := 0;
  v_total integer;
  v_diamonds bigint;
  v_vip_exp bigint;
  v_new_vip integer;
BEGIN
  IF p_quantity < 1 OR p_quantity > 99 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  CASE p_offer_id
    WHEN 'gold-100k' THEN v_cost := 100; v_gold := 100000;
    WHEN 'gold-1200k' THEN v_cost := 1000; v_gold := 1200000;
    WHEN 'energy-60' THEN v_cost := 50; v_energy := 60;
    WHEN 'energy-240' THEN v_cost := 180; v_energy := 240;
    ELSE RAISE EXCEPTION 'INVALID_OFFER';
  END CASE;
  v_total := v_cost * p_quantity;

  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_history := COALESCE(v_save->'marketHistory', '[]'::jsonb);
  SELECT entry INTO v_existing FROM jsonb_array_elements(v_history) AS entry WHERE entry->>'requestId' = p_request_id LIMIT 1;
  IF FOUND THEN
    IF v_existing->>'offerId' IS DISTINCT FROM p_offer_id OR (v_existing->>'quantity')::integer IS DISTINCT FROM p_quantity THEN
      RAISE EXCEPTION 'REQUEST_CONFLICT';
    END IF;
    RETURN v_save;
  END IF;

  v_diamonds := COALESCE((v_save->>'diamonds')::bigint, 0);
  IF v_diamonds < v_total THEN RAISE EXCEPTION 'INSUFFICIENT_DIAMONDS'; END IF;
  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(v_diamonds - v_total), true);
  IF v_gold > 0 THEN
    v_save := jsonb_set(v_save, '{gold}', to_jsonb(COALESCE((v_save->>'gold')::bigint, 0) + v_gold::bigint * p_quantity), true);
  END IF;
  IF v_energy > 0 THEN
    v_save := jsonb_set(v_save, '{energy}', to_jsonb(LEAST(480, COALESCE((v_save->>'energy')::integer, 0) + v_energy * p_quantity)), true);
  END IF;

  v_vip_exp := GREATEST(0, COALESCE((v_save->>'vipExp')::bigint, 0)) + v_total;
  v_new_vip := GREATEST(COALESCE((v_save->>'vip')::integer, 0), public.vip_level_for_exp(v_vip_exp));
  v_save := jsonb_set(v_save, '{vipExp}', to_jsonb(v_vip_exp), true);
  v_save := jsonb_set(v_save, '{vip}', to_jsonb(v_new_vip), true);

  INSERT INTO public.vip_exp_ledger (
    telegram_id, source, request_id, diamonds_spent, vip_exp_delta, vip_exp_after, vip_level_after, meta
  ) VALUES (
    p_telegram_id, 'market_purchase', p_request_id, v_total, v_total, v_vip_exp, v_new_vip,
    jsonb_build_object('offerId', p_offer_id, 'quantity', p_quantity)
  ) ON CONFLICT (telegram_id, source, request_id) DO NOTHING;

  v_save := jsonb_set(v_save, '{marketHistory}', (
    SELECT COALESCE(jsonb_agg(entry), '[]'::jsonb) FROM (
      SELECT entry FROM jsonb_array_elements(v_history) AS entry LIMIT 99
    ) old_entries
  ), true);
  v_save := jsonb_set(v_save, '{marketHistory}', COALESCE(v_save->'marketHistory', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'requestId', p_request_id, 'offerId', p_offer_id, 'quantity', p_quantity,
    'diamonds', v_total, 'gold', v_gold * p_quantity, 'energy', v_energy * p_quantity, 'at', now()
  )), true);
  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  RETURN v_save;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_guild_boss_hit(p_telegram_id bigint, p_damage bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  g uuid;
  n int;
  total bigint;
  v_vip int := 0;
  v_limit int := 3;
BEGIN
  SELECT guild_id INTO g FROM public.guild_members WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF g IS NULL THEN RAISE EXCEPTION 'no guild'; END IF;
  SELECT COALESCE((data->>'vip')::integer, 0) INTO v_vip FROM public.game_saves WHERE telegram_id = p_telegram_id;
  v_limit := 3 + public.vip_extra_dungeon_attempts(COALESCE(v_vip, 0));
  SELECT count(*) INTO n FROM public.guild_boss_hits WHERE telegram_id = p_telegram_id AND day = current_date;
  IF n >= v_limit THEN RAISE EXCEPTION 'daily limit'; END IF;
  INSERT INTO public.guild_boss_hits(guild_id, telegram_id, damage) VALUES (g, p_telegram_id, LEAST(GREATEST(p_damage, 0), 50000000));
  UPDATE public.guild_members SET contribution = contribution + 20 WHERE telegram_id = p_telegram_id;
  SELECT coalesce(sum(damage),0) INTO total FROM public.guild_boss_hits WHERE guild_id = g AND day = current_date;
  RETURN jsonb_build_object('remaining', v_limit - 1 - n, 'limit', v_limit, 'total', total);
END $$;

REVOKE ALL ON FUNCTION public.vip_required_exp(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vip_level_for_exp(bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vip_extra_dungeon_attempts(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vip_direct_purchase(bigint, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vip_claim_gift(bigint, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purchase_market_offer(bigint, text, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_guild_boss_hit(bigint, bigint) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.vip_required_exp(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.vip_level_for_exp(bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.vip_extra_dungeon_attempts(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.vip_direct_purchase(bigint, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.vip_claim_gift(bigint, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.purchase_market_offer(bigint, text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_guild_boss_hit(bigint, bigint) TO service_role;