CREATE TABLE public.promo_packs (
 id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{2,40}$'),
 title text NOT NULL,
 hero_id text,
 price_stars integer NOT NULL CHECK (price_stars BETWEEN 1 AND 100000),
 reference_value text NOT NULL DEFAULT '',
 rewards jsonb NOT NULL DEFAULT '{}'::jsonb,
 image_url text,
 starts_at timestamptz NOT NULL DEFAULT now(),
 ends_at timestamptz NOT NULL,
 purchase_limit integer NOT NULL DEFAULT 1 CHECK (purchase_limit >= 1),
 popup_every_hours integer NOT NULL DEFAULT 24 CHECK (popup_every_hours >= 1),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.promo_packs TO service_role;
ALTER TABLE public.promo_packs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.promo_pack_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 telegram_id bigint NOT NULL,
 pack_id text NOT NULL REFERENCES public.promo_packs(id),
 stars integer NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','delivered','refund_needed')),
 telegram_charge_id text UNIQUE,
 rewards jsonb,
 created_at timestamptz NOT NULL DEFAULT now(),
 paid_at timestamptz
);
CREATE INDEX promo_pack_orders_account ON public.promo_pack_orders(telegram_id, pack_id, status);
GRANT ALL ON public.promo_pack_orders TO service_role;
ALTER TABLE public.promo_pack_orders ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.promo_pack_create_order(p_telegram_id bigint, p_pack_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp' AS $$
DECLARE p public.promo_packs%ROWTYPE; v_id uuid;
BEGIN
 SELECT * INTO p FROM public.promo_packs WHERE id=p_pack_id;
 IF NOT FOUND OR NOT p.active OR now()<p.starts_at OR now()>=p.ends_at THEN RAISE EXCEPTION 'promo.unavailable'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.game_saves WHERE telegram_id=p_telegram_id) THEN RAISE EXCEPTION 'promo.save_missing'; END IF;
 IF (SELECT count(*) FROM public.promo_pack_orders WHERE telegram_id=p_telegram_id AND pack_id=p.id AND status='delivered')>=p.purchase_limit THEN RAISE EXCEPTION 'promo.sold_out'; END IF;
 INSERT INTO public.promo_pack_orders(telegram_id,pack_id,stars) VALUES(p_telegram_id,p.id,p.price_stars) RETURNING id INTO v_id;
 RETURN jsonb_build_object('orderId',v_id,'stars',p.price_stars,'title',p.title);
END $$;

CREATE OR REPLACE FUNCTION public.promo_pack_precheck(p_order uuid, p_telegram_id bigint, p_stars integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp' AS $$
DECLARE o public.promo_pack_orders%ROWTYPE; p public.promo_packs%ROWTYPE;
BEGIN
 SELECT * INTO o FROM public.promo_pack_orders WHERE id=p_order;
 IF NOT FOUND OR o.telegram_id<>p_telegram_id OR o.stars<>p_stars OR o.status<>'pending' THEN RETURN false; END IF;
 SELECT * INTO p FROM public.promo_packs WHERE id=o.pack_id;
 IF NOT p.active OR now()>=p.ends_at THEN RETURN false; END IF;
 RETURN (SELECT count(*) FROM public.promo_pack_orders WHERE telegram_id=p_telegram_id AND pack_id=p.id AND status='delivered')<p.purchase_limit;
END $$;

CREATE OR REPLACE FUNCTION public.promo_pack_deliver(p_order uuid, p_telegram_id bigint, p_stars integer, p_charge text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp' AS $$
DECLARE o public.promo_pack_orders%ROWTYPE; p public.promo_packs%ROWTYPE; v jsonb; r jsonb; k text; n bigint; owned jsonb;
BEGIN
 IF EXISTS(SELECT 1 FROM public.promo_pack_orders WHERE telegram_charge_id=p_charge) THEN RETURN 'duplicate'; END IF;
 SELECT data INTO v FROM public.game_saves WHERE telegram_id=p_telegram_id FOR UPDATE;
 SELECT * INTO o FROM public.promo_pack_orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND OR o.telegram_id<>p_telegram_id OR o.stars<>p_stars THEN RAISE EXCEPTION 'promo.order_mismatch'; END IF;
 IF o.status<>'pending' THEN RETURN o.status; END IF;
 SELECT * INTO p FROM public.promo_packs WHERE id=o.pack_id;
 IF v IS NULL OR (SELECT count(*) FROM public.promo_pack_orders WHERE telegram_id=p_telegram_id AND pack_id=p.id AND status='delivered')>=p.purchase_limit THEN
  UPDATE public.promo_pack_orders SET status='refund_needed',telegram_charge_id=p_charge,paid_at=now() WHERE id=o.id; RETURN 'refund_needed';
 END IF;
 r:=p.rewards;
 v:=jsonb_set(v,'{diamonds}',to_jsonb(COALESCE((v->>'diamonds')::bigint,0)+COALESCE((r->>'diamonds')::bigint,0)),true);
 v:=jsonb_set(v,'{gold}',to_jsonb(COALESCE((v->>'gold')::bigint,0)+COALESCE((r->>'gold')::bigint,0)),true);
 FOREACH k IN ARRAY ARRAY['potionInv','materialInv'] LOOP
  IF jsonb_typeof(v->k) IS DISTINCT FROM 'object' THEN v:=jsonb_set(v,ARRAY[k],'{}',true); END IF;
 END LOOP;
 FOR k,n IN SELECT key,value::bigint FROM jsonb_each_text(COALESCE(r->'potions','{}')) LOOP
  v:=jsonb_set(v,ARRAY['potionInv',k],to_jsonb(COALESCE((v#>>ARRAY['potionInv',k])::bigint,0)+n),true);
 END LOOP;
 FOR k,n IN SELECT key,value::bigint FROM jsonb_each_text(COALESCE(r->'materials','{}')) LOOP
  v:=jsonb_set(v,ARRAY['materialInv',k],to_jsonb(COALESCE((v#>>ARRAY['materialInv',k])::bigint,0)+n),true);
 END LOOP;
 IF p.hero_id IS NOT NULL THEN
  owned:=CASE WHEN jsonb_typeof(v->'ownedHeroIds')='array' THEN v->'ownedHeroIds' ELSE '[]'::jsonb END;
  IF NOT owned ? p.hero_id THEN v:=jsonb_set(v,'{ownedHeroIds}',owned||to_jsonb(p.hero_id),true); END IF;
  IF jsonb_typeof(v->'heroLevels') IS DISTINCT FROM 'object' THEN v:=jsonb_set(v,'{heroLevels}','{}',true); END IF;
  IF (v#>>ARRAY['heroLevels',p.hero_id]) IS NULL THEN v:=jsonb_set(v,ARRAY['heroLevels',p.hero_id],'1',true); END IF;
 END IF;
 UPDATE public.game_saves SET data=v,updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond') WHERE telegram_id=p_telegram_id;
 UPDATE public.promo_pack_orders SET status='delivered',telegram_charge_id=p_charge,paid_at=now(),rewards=r||jsonb_build_object('heroId',p.hero_id) WHERE id=o.id;
 RETURN 'delivered';
END $$;

REVOKE ALL ON FUNCTION public.promo_pack_create_order(bigint,text), public.promo_pack_precheck(uuid,bigint,integer), public.promo_pack_deliver(uuid,bigint,integer,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.promo_pack_create_order(bigint,text), public.promo_pack_precheck(uuid,bigint,integer), public.promo_pack_deliver(uuid,bigint,integer,text) TO service_role;

INSERT INTO public.promo_packs(id,title,hero_id,price_stars,reference_value,rewards,starts_at,ends_at,purchase_limit,popup_every_hours)
VALUES('astra-exclusive','Astra Exclusive Pack','clover-100',400,'3 TON',
 '{"diamonds":10000,"gold":500000,"potions":{"superior":20},"materials":{"ascension_stone":30,"awakening_stone":10}}',
 now(), now()+interval '7 days',1,24);