CREATE TABLE public.shop_products (
 id text PRIMARY KEY, shop text NOT NULL, item_kind text NOT NULL, item_ref text NOT NULL,
 currency text NOT NULL, price integer NOT NULL, quantity integer NOT NULL,
 daily_limit integer, weekly_limit integer, monthly_limit integer,
 shared_key text, active boolean NOT NULL DEFAULT true, deliverable boolean NOT NULL DEFAULT true,
 min_level integer NOT NULL DEFAULT 1, min_stage integer NOT NULL DEFAULT 1, min_tower integer NOT NULL DEFAULT 0,
 vip_required integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT shop_product_values CHECK (price>0 AND quantity>0 AND (daily_limit IS NULL OR daily_limit>0) AND (weekly_limit IS NULL OR weekly_limit>0) AND (monthly_limit IS NULL OR monthly_limit>0) AND min_level>=1 AND min_stage>=1 AND min_tower>=0),
 CONSTRAINT shop_product_kind CHECK (shop IN ('general','arena','guild','special') AND currency IN ('gold','diamonds','honor','guild') AND item_kind IN ('potion','fragment','gear','gold','energy','pending'))
);
GRANT ALL ON public.shop_products TO service_role;
ALTER TABLE public.shop_products ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.shop_purchase_receipts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), telegram_id bigint NOT NULL, product_id text NOT NULL REFERENCES public.shop_products(id),
 request_id text NOT NULL, packages integer NOT NULL, currency text NOT NULL, spent bigint NOT NULL, item_quantity integer NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(telegram_id,request_id)
);
GRANT ALL ON public.shop_purchase_receipts TO service_role;
ALTER TABLE public.shop_purchase_receipts ENABLE ROW LEVEL SECURITY;
CREATE INDEX shop_receipt_player_period ON public.shop_purchase_receipts(telegram_id,created_at,product_id);
CREATE TABLE public.shop_stock_baselines (
 telegram_id bigint NOT NULL, product_id text NOT NULL REFERENCES public.shop_products(id), period_start timestamptz NOT NULL, packages integer NOT NULL,
 PRIMARY KEY(telegram_id, product_id, period_start)
);
GRANT ALL ON public.shop_stock_baselines TO service_role;
ALTER TABLE public.shop_stock_baselines ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.shop_stock_resets (stock_key text PRIMARY KEY, reset_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.shop_stock_resets TO service_role;
ALTER TABLE public.shop_stock_resets ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.shop_admin_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id bigint NOT NULL, action text NOT NULL, product_id text NOT NULL,
 before_data jsonb, after_data jsonb, reason text NOT NULL, request_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(actor_id,request_id)
);
GRANT ALL ON public.shop_admin_audit TO service_role;
ALTER TABLE public.shop_admin_audit ENABLE ROW LEVEL SECURITY;
INSERT INTO public.shop_products(id,shop,item_kind,item_ref,currency,price,quantity,daily_limit,weekly_limit,vip_required,active)
 SELECT id,shop,item_kind,item_ref,CASE WHEN shop='arena' THEN 'honor' ELSE 'guild' END,price,quantity,
 CASE WHEN item_kind='potion' THEN CASE item_ref WHEN 'basic' THEN 10 WHEN 'medium' THEN 5 WHEN 'advanced' THEN 3 ELSE weekly_limit END
 WHEN id LIKE '%ssr%' OR item_ref LIKE '%ssr%' THEN 1 ELSE weekly_limit END,weekly_limit,vip_required,active
 FROM public.point_shop_offers;
INSERT INTO public.shop_products(id,shop,item_kind,item_ref,currency,price,quantity,daily_limit,min_stage)
 SELECT 'potion-'||(p->>'id'),'general','potion',p->>'id','diamonds',(p->>'gems')::integer,(p->>'quantity')::integer,
 CASE p->>'id' WHEN 'basic' THEN 10 WHEN 'medium' THEN 5 WHEN 'advanced' THEN 3 ELSE (p->>'dailyLimit')::integer END,
 ((p->>'chapter')::integer-1)*10+1
 FROM public.hero_economy_config c CROSS JOIN LATERAL jsonb_array_elements(c.potions) p WHERE c.id='default';
INSERT INTO public.shop_products(id,shop,item_kind,item_ref,currency,price,quantity) VALUES
 ('gold-100k','general','gold','gold','diamonds',100,100000),('gold-1200k','general','gold','gold','diamonds',1000,1200000),
 ('energy-60','general','energy','energy','diamonds',50,60),('energy-240','general','energy','energy','diamonds',180,240);
INSERT INTO public.shop_products(id,shop,item_kind,item_ref,currency,price,quantity,daily_limit,active,deliverable) VALUES
 ('ref-frag','general','pending','frag','gold',500000,10,1,false,false),
 ('ref-asc','general','pending','asc','gold',120000,10,3,false,false),
 ('ref-awk','general','pending','awk','gold',350000,5,2,false,false),
 ('ref-book','general','pending','book','gold',750000,1,2,false,false),
 ('ref-ess','general','pending','ess','gold',200000,20,3,false,false),
 ('ref-chest','general','pending','chest','gold',1500000,1,1,false,false),
 ('ref-armor','general','pending','armor','gold',2000000,1,1,false,false),
 ('ref-ticket','general','pending','ticket','gold',1000000,1,2,false,false),
 ('ref-exp','general','pending','exp','gold',80000,10,3,false,false),
 ('ref-gold','general','pending','gold','diamonds',300,500000,NULL,false,false),
 ('fragment-bundle','special','pending','fragment-bundle','diamonds',100000,1,1,false,false);
INSERT INTO public.shop_purchase_receipts(id,telegram_id,product_id,request_id,packages,currency,spent,item_quantity,created_at)
 SELECT id,telegram_id,offer_id,'legacy-point:'||id,1,CASE WHEN shop='arena' THEN 'honor' ELSE 'guild' END,price,quantity,created_at FROM public.point_shop_purchases;
INSERT INTO public.shop_stock_baselines(telegram_id,product_id,period_start,packages)
 SELECT s.telegram_id,'potion-'||p.key,((s.data->'potionShopUsage'->>'day')::date::timestamp AT TIME ZONE 'UTC'),(p.value)::integer
 FROM public.game_saves s CROSS JOIN LATERAL jsonb_each_text(COALESCE(s.data->'potionShopUsage'->'purchases','{}'::jsonb)) p
 WHERE s.data->'potionShopUsage'->>'day' ~ '^\d{4}-\d{2}-\d{2}$' AND EXISTS(SELECT 1 FROM public.shop_products WHERE id='potion-'||p.key);
CREATE OR REPLACE FUNCTION public.shop_stock_used(p_user bigint,p_product text,p_start timestamptz,p_now timestamptz)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT (COALESCE((SELECT SUM(r.packages) FROM public.shop_purchase_receipts r JOIN public.shop_products q ON q.id=r.product_id
 WHERE r.telegram_id=p_user AND COALESCE(q.shared_key,q.id)=COALESCE(p.shared_key,p.id) AND r.created_at>=GREATEST(p_start,COALESCE(z.reset_at,p_start)) AND r.created_at<=p_now),0)
 +COALESCE((SELECT SUM(b.packages) FROM public.shop_stock_baselines b JOIN public.shop_products q ON q.id=b.product_id
 WHERE b.telegram_id=p_user AND COALESCE(q.shared_key,q.id)=COALESCE(p.shared_key,p.id) AND b.period_start>=GREATEST(p_start,COALESCE(z.reset_at,p_start)) AND b.period_start<=p_now),0))::integer
 FROM public.shop_products p LEFT JOIN public.shop_stock_resets z ON z.stock_key=COALESCE(p.shared_key,p.id) WHERE p.id=p_product;
$$;
CREATE OR REPLACE FUNCTION public.shop_player_view(p_user bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_now timestamptz:=now(); v_day timestamptz:=date_trunc('day',v_now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'; v_save jsonb;
BEGIN
 SELECT data INTO v_save FROM public.game_saves WHERE telegram_id=p_user;
 RETURN jsonb_build_object('serverNow',v_now,'dailyResetAt',v_day+interval '1 day','guest',p_user IS NULL,'products',COALESCE((
 SELECT jsonb_agg(to_jsonb(p)||jsonb_build_object('dailyUsed',COALESCE(public.shop_stock_used(p_user,p.id,v_day,v_now),0),
 'weeklyUsed',COALESCE(public.shop_stock_used(p_user,p.id,date_trunc('week',v_now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',v_now),0),
 'monthlyUsed',COALESCE(public.shop_stock_used(p_user,p.id,date_trunc('month',v_now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',v_now),0),
 'locked',COALESCE((v_save->>'level')::integer,1)<p.min_level OR COALESCE((v_save->>'stage')::integer,1)<p.min_stage OR COALESCE((v_save->>'towerFloor')::integer,0)<p.min_tower OR public.point_save_vip(COALESCE(v_save,'{}'))<p.vip_required) ORDER BY p.id)
 FROM public.shop_products p),'[]'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION public.shop_purchase(p_telegram_id bigint,p_product_id text,p_packages integer,p_request_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_save jsonb; p public.shop_products%ROWTYPE; r public.shop_purchase_receipts%ROWTYPE;
 v_now timestamptz:=clock_timestamp(); v_balance bigint; v_cost bigint; v_path text[]; v_current bigint; v_vip_exp bigint; v_vip integer; v_old jsonb;
BEGIN
 IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' OR p_packages NOT BETWEEN 1 AND 99 THEN RAISE EXCEPTION 'shop.invalid'; END IF;
 SELECT data INTO v_save FROM public.game_saves WHERE telegram_id=p_telegram_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'shop.save_missing'; END IF;
 v_now:=clock_timestamp();
 SELECT * INTO r FROM public.shop_purchase_receipts WHERE telegram_id=p_telegram_id AND request_id=p_request_id;
 IF FOUND THEN
  IF r.product_id<>p_product_id OR r.packages<>p_packages THEN RAISE EXCEPTION 'shop.conflict'; END IF;
  RETURN v_save;
 END IF;
 SELECT to_jsonb(b) INTO v_old FROM public.point_shop_purchases b WHERE telegram_id=p_telegram_id AND request_id=p_request_id;
 IF FOUND THEN IF v_old->>'offer_id'<>p_product_id OR p_packages<>1 THEN RAISE EXCEPTION 'shop.conflict'; END IF; RETURN v_save; END IF;
 SELECT e INTO v_old FROM jsonb_array_elements(COALESCE(v_save->'marketHistory','[]')) e WHERE e->>'requestId'=p_request_id;
 IF FOUND THEN IF v_old->>'offerId'<>p_product_id OR (v_old->>'quantity')::integer<>p_packages THEN RAISE EXCEPTION 'shop.conflict'; END IF; RETURN v_save; END IF;
 SELECT * INTO p FROM public.shop_products WHERE id=p_product_id FOR SHARE;
 IF NOT FOUND OR NOT p.active OR NOT p.deliverable THEN RAISE EXCEPTION 'shop.unavailable'; END IF;
 IF p.shop IN ('arena','guild') AND (p_packages<>1 OR NOT public.point_shop_offer_visible(p.id,v_now)) THEN RAISE EXCEPTION 'shop.unavailable'; END IF;
 IF COALESCE((v_save->>'level')::integer,1)<p.min_level OR COALESCE((v_save->>'stage')::integer,1)<p.min_stage OR COALESCE((v_save->>'towerFloor')::integer,0)<p.min_tower OR public.point_save_vip(v_save)<p.vip_required THEN RAISE EXCEPTION 'shop.locked'; END IF;
 IF p.daily_limit IS NOT NULL AND public.shop_stock_used(p_telegram_id,p.id,date_trunc('day',v_now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',v_now)+p_packages>p.daily_limit THEN RAISE EXCEPTION 'shop.sold_out'; END IF;
 IF p.weekly_limit IS NOT NULL AND public.shop_stock_used(p_telegram_id,p.id,date_trunc('week',v_now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',v_now)+p_packages>p.weekly_limit THEN RAISE EXCEPTION 'shop.sold_out'; END IF;
 IF p.monthly_limit IS NOT NULL AND public.shop_stock_used(p_telegram_id,p.id,date_trunc('month',v_now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',v_now)+p_packages>p.monthly_limit THEN RAISE EXCEPTION 'shop.sold_out'; END IF;
 IF p.currency='gold' AND p.item_kind='gear' AND p.item_ref ~ '-(ur|lr)-' THEN RAISE EXCEPTION 'shop.unavailable'; END IF;
 v_cost:=p.price::bigint*p_packages;
 v_balance:=CASE WHEN p.currency IN ('honor','guild') THEN public.point_balance(v_save,p.currency) ELSE COALESCE((v_save->>p.currency)::bigint,0) END;
 IF v_balance<v_cost THEN RAISE EXCEPTION 'shop.insufficient'; END IF;
 IF p.currency IN ('honor','guild') THEN v_save:=public.point_with_balance(v_save,p.currency,v_balance-v_cost);
 ELSE v_save:=jsonb_set(v_save,ARRAY[p.currency],to_jsonb(v_balance-v_cost),true); END IF;
 v_path:=CASE p.item_kind WHEN 'potion' THEN ARRAY['potionInv',p.item_ref] WHEN 'fragment' THEN ARRAY['shards',p.item_ref] WHEN 'gear' THEN ARRAY['gearInv',p.item_ref] ELSE ARRAY[p.item_ref] END;
 IF array_length(v_path,1)=2 AND jsonb_typeof(v_save->v_path[1]) IS DISTINCT FROM 'object' THEN v_save:=jsonb_set(v_save,ARRAY[v_path[1]],'{}',true); END IF;
 v_current:=COALESCE((v_save#>>v_path)::bigint,0)+p.quantity::bigint*p_packages;
 IF p.item_kind='energy' THEN v_current:=LEAST(480,v_current); END IF;
 v_save:=jsonb_set(v_save,v_path,to_jsonb(v_current),true);
 IF p.currency='diamonds' THEN
  v_vip_exp:=GREATEST(0,COALESCE((v_save->>'vipExp')::bigint,0))+v_cost; v_vip:=GREATEST(public.point_save_vip(v_save),public.vip_level_for_exp(v_vip_exp));
  v_save:=jsonb_set(jsonb_set(v_save,'{vipExp}',to_jsonb(v_vip_exp),true),'{vip}',to_jsonb(v_vip),true);
  INSERT INTO public.vip_exp_ledger(telegram_id,source,request_id,diamonds_spent,vip_exp_delta,vip_exp_after,vip_level_after,meta)
  VALUES(p_telegram_id,'market_purchase',p_request_id,v_cost,v_cost,v_vip_exp,v_vip,jsonb_build_object('offerId',p.id,'quantity',p_packages));
  PERFORM public.record_diamond_accounting(p_telegram_id,'spend',-v_cost,'market_purchase',p_request_id,jsonb_build_object('offerId',p.id));
 END IF;
 IF p.shop IN ('arena','guild') THEN
  INSERT INTO public.point_shop_purchases(telegram_id,offer_id,shop,price,item_kind,item_ref,quantity,vip_level,week_start,request_id)
  VALUES(p_telegram_id,p.id,p.shop,v_cost,p.item_kind,p.item_ref,p.quantity*p_packages,public.point_save_vip(v_save),public.point_week_start(v_now),p_request_id);
  INSERT INTO public.point_currency_ledger(telegram_id,currency,source,delta,balance_after,ref) VALUES(p_telegram_id,p.currency,'shop',-v_cost,v_balance-v_cost,'shop:'||p_request_id);
 END IF;
 INSERT INTO public.shop_purchase_receipts(telegram_id,product_id,request_id,packages,currency,spent,item_quantity,created_at) VALUES(p_telegram_id,p.id,p_request_id,p_packages,p.currency,v_cost,p.quantity*p_packages,v_now);
 UPDATE public.game_saves SET data=v_save,updated_at=v_now WHERE telegram_id=p_telegram_id;
 RETURN v_save;
END $$;
CREATE OR REPLACE FUNCTION public.point_shop_purchase(p_telegram_id bigint,p_offer_id text,p_request_id text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$ SELECT public.shop_purchase(p_telegram_id,p_offer_id,1,p_request_id) $$;
CREATE OR REPLACE FUNCTION public.purchase_market_offer(p_telegram_id bigint,p_offer_id text,p_quantity integer,p_request_id text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$ SELECT public.shop_purchase(p_telegram_id,p_offer_id,p_quantity,p_request_id) $$;
CREATE OR REPLACE FUNCTION public.shop_admin_mutate(p_actor bigint,p_product text,p_patch jsonb,p_reset boolean,p_reason text,p_request text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE p public.shop_products%ROWTYPE; v_before jsonb; v_key text; v_result jsonb;
BEGIN
 IF NOT public.is_admin_telegram_user(p_actor) THEN RAISE EXCEPTION 'shop.forbidden'; END IF;
 IF length(trim(p_reason))<3 OR p_request !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'shop.invalid'; END IF;
 PERFORM pg_advisory_xact_lock(918346);
 SELECT after_data INTO v_result FROM public.shop_admin_audit WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN RETURN v_result; END IF;
 SELECT * INTO p FROM public.shop_products WHERE id=p_product FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'shop.unavailable'; END IF;
 v_before:=to_jsonb(p); v_key:=COALESCE(p.shared_key,p.id);
 IF p_reset THEN
  INSERT INTO public.shop_stock_resets(stock_key,reset_at) VALUES(v_key,clock_timestamp()) ON CONFLICT(stock_key) DO UPDATE SET reset_at=EXCLUDED.reset_at;
  SELECT to_jsonb(z) INTO v_result FROM public.shop_stock_resets z WHERE stock_key=v_key;
 ELSE
  UPDATE public.shop_products SET price=COALESCE((p_patch->>'price')::integer,price),quantity=COALESCE((p_patch->>'quantity')::integer,quantity),
   daily_limit=CASE WHEN p_patch ? 'daily_limit' THEN (p_patch->>'daily_limit')::integer ELSE daily_limit END,
   weekly_limit=CASE WHEN p_patch ? 'weekly_limit' THEN (p_patch->>'weekly_limit')::integer ELSE weekly_limit END,
   monthly_limit=CASE WHEN p_patch ? 'monthly_limit' THEN (p_patch->>'monthly_limit')::integer ELSE monthly_limit END,
   shared_key=CASE WHEN p_patch ? 'shared_key' THEN NULLIF(p_patch->>'shared_key','') ELSE shared_key END,
   active=COALESCE((p_patch->>'active')::boolean,active),min_level=COALESCE((p_patch->>'min_level')::integer,min_level),min_stage=COALESCE((p_patch->>'min_stage')::integer,min_stage),min_tower=COALESCE((p_patch->>'min_tower')::integer,min_tower),updated_at=now() WHERE id=p_product RETURNING * INTO p;
  IF p.active AND NOT p.deliverable THEN RAISE EXCEPTION 'shop.unavailable'; END IF;
  IF p.currency='gold' AND p.item_kind='gear' AND p.item_ref ~ '-(ur|lr)-' THEN RAISE EXCEPTION 'shop.unavailable'; END IF;
  IF p.shared_key IS NOT NULL THEN UPDATE public.shop_products SET daily_limit=p.daily_limit,weekly_limit=p.weekly_limit,monthly_limit=p.monthly_limit WHERE shared_key=p.shared_key; END IF;
  UPDATE public.point_shop_offers SET price=p.price,quantity=p.quantity,weekly_limit=COALESCE(p.weekly_limit,2147483647),active=p.active,updated_at=now() WHERE id=p.id;
  v_result:=to_jsonb(p);
 END IF;
 INSERT INTO public.shop_admin_audit(actor_id,action,product_id,before_data,after_data,reason,request_id) VALUES(p_actor,CASE WHEN p_reset THEN 'reset' ELSE 'update' END,p.id,v_before,v_result,p_reason,p_request);
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.shop_stock_used(bigint,text,timestamptz,timestamptz),public.shop_player_view(bigint),public.shop_purchase(bigint,text,integer,text),public.shop_admin_mutate(bigint,text,jsonb,boolean,text,text),public.point_shop_purchase(bigint,text,text),public.purchase_market_offer(bigint,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.shop_stock_used(bigint,text,timestamptz,timestamptz),public.shop_player_view(bigint),public.shop_purchase(bigint,text,integer,text),public.shop_admin_mutate(bigint,text,jsonb,boolean,text,text),public.point_shop_purchase(bigint,text,text),public.purchase_market_offer(bigint,text,integer,text) TO service_role;