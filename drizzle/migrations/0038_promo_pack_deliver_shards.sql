CREATE OR REPLACE FUNCTION public.promo_pack_deliver(p_order uuid, p_telegram_id bigint, p_stars integer, p_charge text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
 FOREACH k IN ARRAY ARRAY['potionInv','materialInv','shards'] LOOP
  IF jsonb_typeof(v->k) IS DISTINCT FROM 'object' THEN v:=jsonb_set(v,ARRAY[k],'{}',true); END IF;
 END LOOP;
 FOR k,n IN SELECT key,value::bigint FROM jsonb_each_text(COALESCE(r->'potions','{}')) LOOP
  v:=jsonb_set(v,ARRAY['potionInv',k],to_jsonb(COALESCE((v#>>ARRAY['potionInv',k])::bigint,0)+n),true);
 END LOOP;
 FOR k,n IN SELECT key,value::bigint FROM jsonb_each_text(COALESCE(r->'materials','{}')) LOOP
  v:=jsonb_set(v,ARRAY['materialInv',k],to_jsonb(COALESCE((v#>>ARRAY['materialInv',k])::bigint,0)+n),true);
 END LOOP;
 FOR k,n IN SELECT key,value::bigint FROM jsonb_each_text(COALESCE(r->'shards','{}')) LOOP
  v:=jsonb_set(v,ARRAY['shards',k],to_jsonb(COALESCE((v#>>ARRAY['shards',k])::bigint,0)+n),true);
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
END $function$;
UPDATE public.promo_packs SET rewards = (rewards - 'diamonds') || '{"shards":{"bc-asta":50}}'::jsonb WHERE id='astra-exclusive';