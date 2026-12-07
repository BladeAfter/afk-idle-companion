CREATE OR REPLACE FUNCTION public.shop_admin_metrics(p_actor bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT public.is_admin_telegram_user(p_actor) THEN RAISE EXCEPTION 'shop.forbidden'; END IF;
 RETURN COALESCE((SELECT jsonb_agg(to_jsonb(m)) FROM (SELECT product_id,currency,SUM(packages)::bigint AS purchases,SUM(spent)::bigint AS spent FROM public.shop_purchase_receipts GROUP BY product_id,currency) m),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.shop_admin_metrics(bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.shop_admin_metrics(bigint) TO service_role;
-- Acquire a shared configuration lock before any player lock. Admins already acquire its exclusive counterpart.
DO $$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public.shop_purchase(bigint,text,integer,text)'::regprocedure) INTO d;
 d:=replace(d,'SELECT data INTO v_save FROM public.game_saves WHERE telegram_id=p_telegram_id FOR UPDATE;','PERFORM pg_advisory_xact_lock_shared(918346);'||chr(10)||' SELECT data INTO v_save FROM public.game_saves WHERE telegram_id=p_telegram_id FOR UPDATE;');
 EXECUTE d;
 SELECT pg_get_functiondef('public.shop_admin_mutate(bigint,text,jsonb,boolean,text,text)'::regprocedure) INTO d;
 d:=replace(d,'IF p.shared_key IS NOT NULL THEN UPDATE public.shop_products SET', 'IF p.shared_key IS NOT NULL AND EXISTS(SELECT 1 FROM public.shop_products q WHERE q.shared_key=p.shared_key AND (q.item_kind<>p.item_kind OR q.item_ref<>p.item_ref)) THEN RAISE EXCEPTION ''shop.invalid''; END IF;'||chr(10)||' IF p.shared_key IS NOT NULL THEN UPDATE public.shop_products SET');
 EXECUTE d;
END $$;
INSERT INTO public.shop_purchase_receipts(telegram_id,product_id,request_id,packages,currency,spent,item_quantity,created_at)
 SELECT s.telegram_id,e->>'offerId','legacy-market:'||(e->>'requestId'),(e->>'quantity')::integer,'diamonds',(e->>'diamonds')::bigint,
 COALESCE((e->>'gold')::integer,0)+COALESCE((e->>'energy')::integer,0),(e->>'at')::timestamptz
 FROM public.game_saves s CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s.data->'marketHistory','[]')) e
 WHERE EXISTS(SELECT 1 FROM public.shop_products p WHERE p.id=e->>'offerId') AND e->>'at' IS NOT NULL AND e->>'requestId' IS NOT NULL
 ON CONFLICT(telegram_id,request_id) DO NOTHING;