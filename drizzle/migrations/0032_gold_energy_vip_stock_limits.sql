ALTER TABLE public.shop_products ADD COLUMN vip_daily_step integer NOT NULL DEFAULT 0 CHECK (vip_daily_step BETWEEN 0 AND 100);
UPDATE public.shop_products SET daily_limit=3,vip_daily_step=1 WHERE id IN ('gold-100k','gold-1200k','energy-60','energy-240');
CREATE OR REPLACE FUNCTION public.shop_daily_limit(p_id text,p_vip integer) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$ SELECT daily_limit+vip_daily_step*GREATEST(0,LEAST(15,p_vip)) FROM public.shop_products WHERE id=p_id $$;
REVOKE ALL ON FUNCTION public.shop_daily_limit(text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.shop_daily_limit(text,integer) TO service_role;
DO $$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef('public.shop_purchase(bigint,text,integer,text)'::regprocedure) INTO d;
 d:=replace(d,'IF p.daily_limit IS NOT NULL AND','IF public.shop_daily_limit(p.id,public.point_save_vip(v_save)) IS NOT NULL AND');
 d:=replace(d,'+p_packages>p.daily_limit THEN','+p_packages>public.shop_daily_limit(p.id,public.point_save_vip(v_save)) THEN'); EXECUTE d;
 SELECT pg_get_functiondef('public.shop_player_view(bigint)'::regprocedure) INTO d;
 d:=replace(d,'''dailyUsed'',COALESCE','''daily_limit'',public.shop_daily_limit(p.id,public.point_save_vip(COALESCE(v_save,''{}''))),''dailyUsed'',COALESCE'); EXECUTE d;
 SELECT pg_get_functiondef('public.shop_admin_mutate(bigint,text,jsonb,boolean,text,text)'::regprocedure) INTO d;
 d:=replace(d,'weekly_limit=COALESCE(p.weekly_limit,2147483647),','');
 d:=replace(d,'UPDATE public.shop_products SET price=', 'UPDATE public.shop_products SET vip_daily_step=COALESCE((p_patch->>''vip_daily_step'')::integer,vip_daily_step),price='); EXECUTE d;
END $$;
COMMENT ON COLUMN public.point_shop_offers.weekly_limit IS 'DEPRECATED: stock authority is shop_products.weekly_limit and shop_purchase_receipts; retained for legacy readers only.';