CREATE TABLE public.summon_config (
  id text PRIMARY KEY,
  config jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.summon_config TO anon, authenticated;
GRANT ALL ON public.summon_config TO service_role;
ALTER TABLE public.summon_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read summon configuration" ON public.summon_config FOR SELECT TO anon, authenticated USING (true);
CREATE TABLE public.summon_batches (
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id), request_id uuid NOT NULL,
  mode text NOT NULL CHECK(mode IN ('basic','heroic','friendship')), count integer NOT NULL,
  cost bigint NOT NULL CHECK(cost>=0), currency text NOT NULL CHECK(currency IN ('gold','diamonds','hearts')),
  results jsonb NOT NULL, result_state jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(telegram_id,request_id)
);
GRANT ALL ON public.summon_batches TO service_role;
ALTER TABLE public.summon_batches ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.summon_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),
  request_id uuid NOT NULL, pull_index integer NOT NULL, mode text NOT NULL CHECK(mode IN ('basic','heroic','friendship')),
  cost bigint NOT NULL CHECK(cost>=0), currency text NOT NULL, hero_id text NOT NULL,
  rarity text NOT NULL CHECK(rarity IN ('n','r','sr','ssr','ur','lr')), banner text,
  guarantee text CHECK(guarantee IS NULL OR guarantee IN ('sr','ssr','ur','lr')),
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(telegram_id,request_id,pull_index)
);
GRANT ALL ON public.summon_history TO service_role;
ALTER TABLE public.summon_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX summon_history_mode_created_idx ON public.summon_history(mode,created_at DESC);
CREATE INDEX summon_history_rarity_idx ON public.summon_history(rarity,mode);
CREATE INDEX summon_history_user_idx ON public.summon_history(telegram_id,created_at DESC);
CREATE FUNCTION public.summon_commit(
  p_user bigint,p_request uuid,p_mode text,p_count integer,p_cost bigint,p_currency text,
  p_results jsonb,p_next_state jsonb,p_pity jsonb,p_expected_updated_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_save jsonb; v_updated timestamptz; v_existing summon_batches%ROWTYPE; v_hearts bigint; v_balance bigint;
 v_cost bigint; v_currency text; v_result jsonb; v_vip_exp bigint; v_vip integer;
BEGIN
  IF p_mode NOT IN ('basic','heroic','friendship') OR jsonb_typeof(p_results)<>'array' OR jsonb_array_length(p_results)<>p_count THEN RAISE EXCEPTION 'INVALID_SUMMON'; END IF;
  v_currency:=CASE p_mode WHEN 'basic' THEN 'gold' WHEN 'heroic' THEN 'diamonds' ELSE 'hearts' END;
  v_cost:=CASE WHEN p_mode='basic' AND p_count=1 THEN 100000 WHEN p_mode='basic' AND p_count=10 THEN 900000
    WHEN p_mode='heroic' AND p_count=1 THEN 10000 WHEN p_mode='heroic' AND p_count=5 THEN 45000 WHEN p_mode='heroic' AND p_count=10 THEN 85000
    WHEN p_mode='friendship' AND p_count IN (1,10) THEN p_count*100 ELSE -1 END;
  IF v_cost<0 OR p_cost<>v_cost OR p_currency<>v_currency THEN RAISE EXCEPTION 'INVALID_SUMMON_COST'; END IF;
  SELECT data,updated_at INTO v_save,v_updated FROM game_saves WHERE telegram_id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Save not found'; END IF;
  SELECT * INTO v_existing FROM summon_batches WHERE telegram_id=p_user AND request_id=p_request;
  IF FOUND THEN RETURN jsonb_build_object('state',v_existing.result_state,'results',v_existing.results,'hearts',(SELECT hearts FROM friendship_wallets WHERE telegram_id=p_user)); END IF;
  IF v_updated<>p_expected_updated_at THEN RAISE EXCEPTION 'SUMMON_CONFLICT'; END IF;
  IF p_mode='friendship' THEN
    INSERT INTO friendship_wallets(telegram_id) VALUES(p_user) ON CONFLICT DO NOTHING;
    SELECT hearts INTO v_hearts FROM friendship_wallets WHERE telegram_id=p_user FOR UPDATE;
    IF v_hearts<p_cost THEN RAISE EXCEPTION 'Not enough hearts'; END IF;
    UPDATE friendship_wallets SET hearts=hearts-p_cost WHERE telegram_id=p_user RETURNING hearts INTO v_hearts;
  ELSE
    v_balance:=COALESCE((v_save->>p_currency)::bigint,0);
    IF v_balance<p_cost THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
    IF COALESCE((p_next_state->>p_currency)::bigint,-1)<>v_balance-p_cost THEN RAISE EXCEPTION 'INVALID_NEXT_BALANCE'; END IF;
  END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_results) item WHERE item->>'heroId' !~ '^[a-z0-9-]{1,64}$' OR item->>'rarity' NOT IN ('n','r','sr','ssr','ur','lr')) THEN RAISE EXCEPTION 'INVALID_HERO'; END IF;
  v_save:=jsonb_set(p_next_state,'{summonPity}',p_pity,true);
  UPDATE game_saves SET data=v_save,updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 millisecond') WHERE telegram_id=p_user;
  v_result:=jsonb_build_object('state',v_save,'results',p_results,'hearts',v_hearts);
  INSERT INTO summon_batches(telegram_id,request_id,mode,count,cost,currency,results,result_state) VALUES(p_user,p_request,p_mode,p_count,p_cost,p_currency,p_results,v_save);
  INSERT INTO summon_history(telegram_id,request_id,pull_index,mode,cost,currency,hero_id,rarity,banner,guarantee)
  SELECT p_user,p_request,ordinality,p_mode,p_cost/p_count,p_currency,item->>'heroId',item->>'rarity',NULLIF(item->>'banner',''),NULLIF(item->>'guarantee','') FROM jsonb_array_elements(p_results) WITH ORDINALITY AS item(item,ordinality);
  IF p_mode='heroic' THEN
    PERFORM record_diamond_accounting(p_user,'spend',-p_cost,'summon',p_request::text,jsonb_build_object('count',p_count));
    v_vip_exp:=COALESCE((v_save->>'vipExp')::bigint,0); v_vip:=COALESCE((v_save->>'vip')::integer,0);
    INSERT INTO vip_exp_ledger(telegram_id,source,request_id,diamonds_spent,vip_exp_delta,vip_exp_after,vip_level_after,meta)
    VALUES(p_user,'heroic_summon',p_request::text,p_cost,p_cost,v_vip_exp,v_vip,jsonb_build_object('count',p_count)) ON CONFLICT(telegram_id,source,request_id) DO NOTHING;
  END IF;
  RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.summon_commit(bigint,uuid,text,integer,bigint,text,jsonb,jsonb,jsonb,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.summon_commit(bigint,uuid,text,integer,bigint,text,jsonb,jsonb,jsonb,timestamptz) TO service_role;