CREATE TABLE public.point_shop_offers (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{1,64}$'),
  shop text NOT NULL CHECK (shop IN ('arena','guild')),
  rotation text NOT NULL CHECK (rotation IN ('permanent','daily','weekly','vip')),
  rotation_group text,
  item_kind text NOT NULL CHECK (item_kind IN ('potion','fragment','gear')),
  item_ref text NOT NULL CHECK (item_ref ~ '^[a-z0-9-]{1,64}$'),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000),
  price integer NOT NULL CHECK (price BETWEEN 1 AND 10000000),
  weekly_limit integer NOT NULL CHECK (weekly_limit BETWEEN 1 AND 5),
  vip_required integer NOT NULL DEFAULT 0 CHECK (vip_required BETWEEN 0 AND 15),
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((rotation IN ('daily','weekly')) = (rotation_group IS NOT NULL))
);
CREATE INDEX point_shop_offers_shop_idx ON public.point_shop_offers (shop, sort);
GRANT ALL ON public.point_shop_offers TO service_role;
ALTER TABLE public.point_shop_offers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.point_shop_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL,
  offer_id text NOT NULL REFERENCES public.point_shop_offers(id),
  shop text NOT NULL,
  price integer NOT NULL,
  item_kind text NOT NULL,
  item_ref text NOT NULL,
  quantity integer NOT NULL,
  vip_level integer NOT NULL,
  week_start date NOT NULL,
  request_id text NOT NULL CHECK (request_id ~ '^[a-zA-Z0-9-]{8,80}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (telegram_id, request_id)
);
CREATE INDEX point_shop_purchases_week_idx ON public.point_shop_purchases (telegram_id, offer_id, week_start);
CREATE INDEX point_shop_purchases_offer_idx ON public.point_shop_purchases (offer_id);
GRANT ALL ON public.point_shop_purchases TO service_role;
ALTER TABLE public.point_shop_purchases ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.point_currency_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL,
  currency text NOT NULL CHECK (currency IN ('honor','guild')),
  source text NOT NULL CHECK (source ~ '^[a-z_]{1,32}$'),
  delta integer NOT NULL,
  balance_after bigint NOT NULL,
  ref text NOT NULL CHECK (length(ref) BETWEEN 1 AND 120),
  counterparty bigint,
  note text,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (telegram_id, currency, ref)
);
CREATE INDEX point_currency_ledger_day_idx ON public.point_currency_ledger (telegram_id, currency, day);
CREATE INDEX point_currency_ledger_recent_idx ON public.point_currency_ledger (telegram_id, created_at DESC);
GRANT ALL ON public.point_currency_ledger TO service_role;
ALTER TABLE public.point_currency_ledger ENABLE ROW LEVEL SECURITY;

-- Reporting view for the economy report (server only).
CREATE VIEW public.point_economy_daily WITH (security_invoker = true) AS
  SELECT day, currency,
    sum(GREATEST(delta, 0))::bigint AS generated,
    sum(GREATEST(-delta, 0))::bigint AS consumed,
    count(*) FILTER (WHERE note IS NOT NULL)::bigint AS flagged,
    count(DISTINCT telegram_id)::bigint AS players
  FROM public.point_currency_ledger GROUP BY day, currency;
GRANT SELECT ON public.point_economy_daily TO service_role;

CREATE OR REPLACE FUNCTION public.point_utc_day(p_now timestamptz) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT ((p_now AT TIME ZONE 'utc')::date - date '1970-01-01')::integer
$$;

CREATE OR REPLACE FUNCTION public.point_week_start(p_now timestamptz) RETURNS date
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT date_trunc('week', (p_now AT TIME ZONE 'utc'))::date
$$;

-- Same formula as src/game/core/pointShop.ts offerVisible.
CREATE OR REPLACE FUNCTION public.point_shop_offer_visible(p_offer_id text, p_now timestamptz) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_offer public.point_shop_offers%ROWTYPE;
  v_count integer;
  v_index integer;
  v_period integer;
BEGIN
  SELECT * INTO v_offer FROM public.point_shop_offers WHERE id = p_offer_id;
  IF NOT FOUND OR NOT v_offer.active THEN RETURN false; END IF;
  IF v_offer.rotation IN ('permanent','vip') THEN RETURN true; END IF;
  WITH g AS (
    SELECT id, row_number() OVER (ORDER BY sort, id) - 1 AS idx
    FROM public.point_shop_offers
    WHERE shop = v_offer.shop AND rotation_group = v_offer.rotation_group AND active
  ) SELECT (SELECT count(*) FROM g), (SELECT idx FROM g WHERE id = p_offer_id) INTO v_count, v_index;
  v_period := CASE WHEN v_offer.rotation = 'daily' THEN public.point_utc_day(p_now)
    ELSE floor((public.point_utc_day(p_now) + 3) / 7.0)::integer END;
  RETURN v_count > 0 AND v_index = v_period % v_count;
END $$;

CREATE OR REPLACE FUNCTION public.point_save_vip(p_data jsonb) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT GREATEST(
    LEAST(15, GREATEST(0, COALESCE(floor((p_data->>'vip')::numeric)::integer, 0))),
    public.vip_level_for_exp(GREATEST(0, COALESCE(floor((p_data->>'vipExp')::numeric)::bigint, 0)))
  )
$$;

CREATE OR REPLACE FUNCTION public.point_balance(p_data jsonb, p_currency text) RETURNS bigint
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT GREATEST(0, COALESCE(floor((CASE WHEN p_currency = 'honor' THEN p_data->>'honorPoints'
    ELSE p_data->'guildEconomy'->>'coins' END)::numeric)::bigint, 0))
$$;

CREATE OR REPLACE FUNCTION public.point_with_balance(p_data jsonb, p_currency text, p_balance bigint) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN p_currency = 'honor' THEN jsonb_set(p_data, '{honorPoints}', to_jsonb(p_balance), true)
    ELSE jsonb_set(p_data, '{guildEconomy}',
      COALESCE(CASE WHEN jsonb_typeof(p_data->'guildEconomy') = 'object' THEN p_data->'guildEconomy' END,
        '{"contribution":{},"history":[]}'::jsonb) || jsonb_build_object('coins', p_balance), true) END
$$;

-- Awards Honor Points or Guild Coins once per reference, within the approved daily caps.
CREATE OR REPLACE FUNCTION public.point_award(p_telegram_id bigint, p_currency text, p_source text, p_amount integer, p_ref text, p_counterparty bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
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
    WHERE telegram_id = p_telegram_id AND currency = p_currency AND day = v_day AND delta > 0 AND source <> 'shop';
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
END $$;

-- Buys one point-store offer: validates rotation, VIP, weekly stock and balance in one locked transaction.
CREATE OR REPLACE FUNCTION public.point_shop_purchase(p_telegram_id bigint, p_offer_id text, p_request_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_data jsonb;
  v_offer public.point_shop_offers%ROWTYPE;
  v_existing public.point_shop_purchases%ROWTYPE;
  v_currency text;
  v_vip integer;
  v_week date := public.point_week_start(now());
  v_used integer;
  v_balance bigint;
  v_path text[];
  v_current bigint;
BEGIN
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  SELECT data INTO v_data FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_data := COALESCE(v_data, '{}'::jsonb);

  SELECT * INTO v_existing FROM public.point_shop_purchases WHERE telegram_id = p_telegram_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_existing.offer_id <> p_offer_id THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
    RETURN v_data;
  END IF;

  SELECT * INTO v_offer FROM public.point_shop_offers WHERE id = p_offer_id;
  IF NOT FOUND OR NOT public.point_shop_offer_visible(p_offer_id, now()) THEN RAISE EXCEPTION 'OFFER_UNAVAILABLE'; END IF;
  v_vip := public.point_save_vip(v_data);
  IF v_vip < v_offer.vip_required THEN RAISE EXCEPTION 'VIP_REQUIRED'; END IF;
  SELECT count(*) INTO v_used FROM public.point_shop_purchases
    WHERE telegram_id = p_telegram_id AND offer_id = p_offer_id AND week_start = v_week;
  IF v_used >= v_offer.weekly_limit THEN RAISE EXCEPTION 'WEEKLY_LIMIT'; END IF;
  v_currency := CASE WHEN v_offer.shop = 'arena' THEN 'honor' ELSE 'guild' END;
  v_balance := public.point_balance(v_data, v_currency);
  IF v_balance < v_offer.price THEN RAISE EXCEPTION 'INSUFFICIENT_POINTS'; END IF;
  v_balance := v_balance - v_offer.price;
  v_data := public.point_with_balance(v_data, v_currency, v_balance);

  v_path := CASE v_offer.item_kind WHEN 'potion' THEN ARRAY['potionInv'] WHEN 'fragment' THEN ARRAY['shards'] ELSE ARRAY['gearInv'] END;
  IF jsonb_typeof(v_data #> v_path) IS DISTINCT FROM 'object' THEN v_data := jsonb_set(v_data, v_path, '{}'::jsonb, true); END IF;
  v_current := GREATEST(0, COALESCE(floor((v_data #> v_path ->> v_offer.item_ref)::numeric)::bigint, 0));
  v_data := jsonb_set(v_data, v_path || v_offer.item_ref, to_jsonb(v_current + v_offer.quantity), true);

  UPDATE public.game_saves SET data = v_data, updated_at = now() WHERE telegram_id = p_telegram_id;
  INSERT INTO public.point_shop_purchases(telegram_id, offer_id, shop, price, item_kind, item_ref, quantity, vip_level, week_start, request_id)
  VALUES (p_telegram_id, p_offer_id, v_offer.shop, v_offer.price, v_offer.item_kind, v_offer.item_ref, v_offer.quantity, v_vip, v_week, p_request_id);
  INSERT INTO public.point_currency_ledger(telegram_id, currency, source, delta, balance_after, ref)
  VALUES (p_telegram_id, v_currency, 'shop', -v_offer.price, v_balance, 'shop:' || p_request_id);
  RETURN v_data;
END $$;

REVOKE ALL ON FUNCTION public.point_utc_day(timestamptz), public.point_week_start(timestamptz), public.point_shop_offer_visible(text, timestamptz),
  public.point_save_vip(jsonb), public.point_balance(jsonb, text), public.point_with_balance(jsonb, text, bigint),
  public.point_award(bigint, text, text, integer, text, bigint), public.point_shop_purchase(bigint, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.point_utc_day(timestamptz), public.point_week_start(timestamptz), public.point_shop_offer_visible(text, timestamptz),
  public.point_save_vip(jsonb), public.point_balance(jsonb, text), public.point_with_balance(jsonb, text, bigint),
  public.point_award(bigint, text, text, integer, text, bigint), public.point_shop_purchase(bigint, text, text) TO service_role;

INSERT INTO public.point_shop_offers (id, shop, rotation, rotation_group, item_kind, item_ref, quantity, price, weekly_limit, vip_required, sort) VALUES
  ('arena-potion-basic', 'arena', 'permanent', NULL, 'potion', 'basic', 10, 250, 5, 0, 10),
  ('arena-potion-medium', 'arena', 'permanent', NULL, 'potion', 'medium', 10, 600, 4, 0, 20),
  ('arena-potion-advanced', 'arena', 'permanent', NULL, 'potion', 'advanced', 5, 1200, 3, 0, 30),
  ('arena-daily-sr-1', 'arena', 'daily', 'arena-sr', 'fragment', 'db-gohan', 5, 2000, 3, 0, 40),
  ('arena-daily-sr-2', 'arena', 'daily', 'arena-sr', 'fragment', 'db-piccolo', 5, 2000, 3, 0, 41),
  ('arena-daily-sr-3', 'arena', 'daily', 'arena-sr', 'fragment', 'db-trunks', 5, 2000, 3, 0, 42),
  ('arena-weekly-ssr-1', 'arena', 'weekly', 'arena-ssr', 'fragment', 'bc-noelle', 5, 4000, 2, 0, 50),
  ('arena-weekly-ssr-2', 'arena', 'weekly', 'arena-ssr', 'fragment', 'clover-11', 5, 4000, 2, 0, 51),
  ('arena-weekly-ssr-3', 'arena', 'weekly', 'arena-ssr', 'fragment', 'clover-12', 5, 4000, 2, 0, 52),
  ('arena-weekly-ssr-4', 'arena', 'weekly', 'arena-ssr', 'fragment', 'clover-13', 5, 4000, 2, 0, 53),
  ('arena-weekly-ur-1', 'arena', 'weekly', 'arena-ur', 'fragment', 'bc-yami', 5, 10000, 1, 0, 60),
  ('arena-weekly-ur-2', 'arena', 'weekly', 'arena-ur', 'fragment', 'clover-14', 5, 10000, 1, 0, 61),
  ('arena-weekly-ur-3', 'arena', 'weekly', 'arena-ur', 'fragment', 'clover-15', 5, 10000, 1, 0, 62),
  ('arena-vip1-medium', 'arena', 'vip', NULL, 'potion', 'medium', 10, 600, 2, 1, 100),
  ('arena-vip4-sr', 'arena', 'vip', NULL, 'fragment', 'db-gohan', 5, 2000, 2, 4, 110),
  ('arena-vip5-ssr', 'arena', 'vip', NULL, 'fragment', 'clover-21', 5, 4000, 1, 5, 120),
  ('arena-vip6-advanced', 'arena', 'vip', NULL, 'potion', 'advanced', 5, 1200, 2, 6, 130),
  ('arena-vip10-ur', 'arena', 'vip', NULL, 'fragment', 'clover-24', 5, 10000, 1, 10, 140),
  ('arena-vip14-ur', 'arena', 'vip', NULL, 'fragment', 'clover-25', 5, 10000, 1, 14, 150),
  ('arena-vip15-ur', 'arena', 'vip', NULL, 'fragment', 'clover-34', 5, 10000, 1, 15, 160),
  ('guild-potion-basic', 'guild', 'permanent', NULL, 'potion', 'basic', 10, 250, 5, 0, 10),
  ('guild-potion-medium', 'guild', 'permanent', NULL, 'potion', 'medium', 10, 600, 4, 0, 20),
  ('guild-weekly-ssr-gear-1', 'guild', 'weekly', 'guild-ssr-gear', 'gear', 'sword-ssr-1', 1, 7500, 1, 0, 30),
  ('guild-weekly-ssr-gear-2', 'guild', 'weekly', 'guild-ssr-gear', 'gear', 'staff-ssr-1', 1, 7500, 1, 0, 31),
  ('guild-weekly-ssr-gear-3', 'guild', 'weekly', 'guild-ssr-gear', 'gear', 'armor-ssr-1', 1, 7500, 1, 0, 32),
  ('guild-weekly-ssr-gear-4', 'guild', 'weekly', 'guild-ssr-gear', 'gear', 'boots-ssr-1', 1, 7500, 1, 0, 33),
  ('guild-weekly-ssr-gear-5', 'guild', 'weekly', 'guild-ssr-gear', 'gear', 'amulet-ssr-1', 1, 7500, 1, 0, 34),
  ('guild-daily-ssr-1', 'guild', 'daily', 'guild-ssr', 'fragment', 'clover-22', 5, 4000, 2, 0, 40),
  ('guild-daily-ssr-2', 'guild', 'daily', 'guild-ssr', 'fragment', 'clover-23', 5, 4000, 2, 0, 41),
  ('guild-daily-ssr-3', 'guild', 'daily', 'guild-ssr', 'fragment', 'clover-31', 5, 4000, 2, 0, 42),
  ('guild-weekly-ur-gear-1', 'guild', 'weekly', 'guild-ur-gear', 'gear', 'sword-ur-1', 1, 20000, 1, 0, 50),
  ('guild-weekly-ur-gear-2', 'guild', 'weekly', 'guild-ur-gear', 'gear', 'staff-ur-1', 1, 20000, 1, 0, 51),
  ('guild-weekly-ur-gear-3', 'guild', 'weekly', 'guild-ur-gear', 'gear', 'armor-ur-1', 1, 20000, 1, 0, 52),
  ('guild-weekly-ur-gear-4', 'guild', 'weekly', 'guild-ur-gear', 'gear', 'boots-ur-1', 1, 20000, 1, 0, 53),
  ('guild-weekly-ur-gear-5', 'guild', 'weekly', 'guild-ur-gear', 'gear', 'amulet-ur-1', 1, 20000, 1, 0, 54),
  ('guild-vip1-basic', 'guild', 'vip', NULL, 'potion', 'basic', 10, 250, 2, 1, 100),
  ('guild-vip5-ssr', 'guild', 'vip', NULL, 'fragment', 'clover-32', 5, 4000, 1, 5, 110),
  ('guild-vip7-ssr-gear', 'guild', 'vip', NULL, 'gear', 'armor-ssr-1', 1, 7500, 1, 7, 120),
  ('guild-vip10-ur', 'guild', 'vip', NULL, 'fragment', 'clover-35', 5, 10000, 1, 10, 130),
  ('guild-vip12-ur-gear', 'guild', 'vip', NULL, 'gear', 'sword-ur-1', 1, 20000, 1, 12, 140),
  ('guild-vip15-ur-gear', 'guild', 'vip', NULL, 'gear', 'amulet-ur-1', 1, 20000, 1, 15, 150);