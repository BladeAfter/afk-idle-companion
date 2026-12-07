-- Run with psql -v ON_ERROR_STOP=1 -f src/game/core/shopStock.database.test.sql.
-- Every fixture and catalog change is rolled back; no player data is changed.
BEGIN;
SELECT pg_advisory_xact_lock(918346);
INSERT INTO public.game_saves(telegram_id,player_name,data) VALUES
 (9900000000041,'Stock transaction QA','{"economyOwned":true,"gold":500000,"diamonds":100000,"exp":77,"stage":251,"towerFloor":251,"playerLevel":1,"vip":0,"vipExp":0,"honorPoints":100000,"guildEconomy":{"coins":100000},"potionInv":{},"shards":{},"gearInv":{}}');
INSERT INTO public.admin_telegram_users(telegram_id,note) VALUES (9900000000041,'Temporary rolled-back stock test');
DO $$
DECLARE v jsonb; a jsonb; old jsonb; i integer; used integer; expected integer; r record; amount integer;
BEGIN
  FOR r IN SELECT * FROM (VALUES ('potion-basic',10),('potion-medium',5),('potion-advanced',3),('ref-asc',3),('ref-awk',2),('ref-book',2),('ref-ess',3),('ref-frag',1),('ref-chest',1),('ref-armor',1),('ref-ticket',2),('fragment-bundle',1)) t(id,cap) LOOP
    SELECT daily_limit INTO expected FROM public.shop_products WHERE id=r.id;
    IF expected IS DISTINCT FROM r.cap THEN RAISE EXCEPTION 'Approved cap mismatch for %',r.id; END IF;
  END LOOP;
  FOR i IN 0..15 LOOP
    IF public.shop_daily_limit('gold-100k',i)<>3+i OR public.shop_daily_limit('energy-60',i)<>3+i THEN RAISE EXCEPTION 'VIP cap mismatch'; END IF;
  END LOOP;
  FOR i IN 1..10 LOOP PERFORM public.shop_purchase(9900000000041,'potion-basic',1,'qa-basic-'||i); END LOOP;
  SELECT data INTO v FROM public.game_saves WHERE telegram_id=9900000000041;
  IF v->'potionInv'->>'basic'<>'200' OR v->>'diamonds'<>'98000' OR v->>'exp'<>'77' OR v->>'gold'<>'500000' THEN RAISE EXCEPTION 'Package delivery or preservation failed'; END IF;
  a:=public.shop_purchase(9900000000041,'potion-basic',1,'qa-basic-1');
  IF a<>v THEN RAISE EXCEPTION 'Duplicate request changed the save'; END IF;
  BEGIN PERFORM public.shop_purchase(9900000000041,'potion-basic',1,'qa-basic-over'); RAISE EXCEPTION 'Daily cap bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.sold_out' THEN RAISE; END IF; END;
  BEGIN PERFORM public.shop_purchase(9900000000041,'potion-medium',1,'qa-basic-1'); RAISE EXCEPTION 'Request binding bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.conflict' THEN RAISE; END IF; END;
  BEGIN PERFORM public.shop_purchase(9900000000041,'ref-ess',1,'qa-unavailable'); RAISE EXCEPTION 'Pending delivery bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.unavailable' THEN RAISE; END IF; END;
  UPDATE public.game_saves SET data=jsonb_set(jsonb_set(data,'{gold}','10000000'),'{diamonds}','1000000') WHERE telegram_id=9900000000041;
  PERFORM public.shop_purchase(9900000000041,'ref-frag',1,'qa-fragment-cindra');
  PERFORM public.shop_purchase(9900000000041,'ref-asc',1,'qa-fragment-kael');
  PERFORM public.shop_purchase(9900000000041,'ref-awk',1,'qa-fragment-orven');
  PERFORM public.shop_purchase(9900000000041,'ref-book',1,'qa-fragment-solara');
  PERFORM public.shop_purchase(9900000000041,'ref-gold',1,'qa-gold-500k');
  PERFORM public.shop_purchase(9900000000041,'fragment-bundle',1,'qa-special-cindra');
  SELECT data INTO v FROM public.game_saves WHERE telegram_id=9900000000041;
  IF v->'shards'->>'clover-9'<>'60' OR v->'shards'->>'clover-6'<>'10' OR v->'shards'->>'clover-10'<>'5' OR v->'shards'->>'clover-11'<>'1' OR v->>'gold'<>'8780000' OR v->>'diamonds'<>'895000' THEN RAISE EXCEPTION 'Approved fragment/gold delivery mismatch'; END IF;
  a:=public.shop_purchase(9900000000041,'fragment-bundle',1,'qa-special-cindra');
  IF a<>v THEN RAISE EXCEPTION 'Special duplicate request changed the save'; END IF;
  UPDATE public.game_saves SET data=jsonb_set(data,'{diamonds}','0') WHERE telegram_id=9900000000041;
  BEGIN PERFORM public.shop_purchase(9900000000041,'potion-medium',1,'qa-insufficient'); RAISE EXCEPTION 'Insufficient balance bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.insufficient' THEN RAISE; END IF; END;
  IF EXISTS(SELECT 1 FROM public.shop_purchase_receipts WHERE request_id IN ('qa-basic-over','qa-unavailable','qa-insufficient')) THEN RAISE EXCEPTION 'Failed purchase consumed stock'; END IF;
  UPDATE public.game_saves SET data=jsonb_set(data,'{diamonds}','98000') WHERE telegram_id=9900000000041;
  PERFORM public.shop_admin_mutate(9900000000041,'potion-medium','{"min_level":2}',false,'QA level gate','qa-level-config');
  BEGIN PERFORM public.shop_purchase(9900000000041,'potion-medium',1,'qa-level-locked'); RAISE EXCEPTION 'Account level gate bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.locked' THEN RAISE; END IF; END;
  UPDATE public.game_saves SET data=jsonb_set(data,'{playerLevel}','2') WHERE telegram_id=9900000000041;
  PERFORM public.shop_purchase(9900000000041,'potion-medium',1,'qa-level-ok');
  -- UTC renewal removes yesterday's daily usage, not its weekly/monthly usage.
  UPDATE public.shop_purchase_receipts SET created_at=(date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')-interval '1 second' WHERE telegram_id=9900000000041 AND product_id='potion-basic';
  used:=public.shop_stock_used(9900000000041,'potion-basic',date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',clock_timestamp());
  IF used<>0 THEN RAISE EXCEPTION 'Daily renewal carried over yesterday purchases'; END IF;
  PERFORM public.shop_purchase(9900000000041,'potion-basic',1,'qa-next-day');
  -- Shared caps count all stores without changing currency or package quantity.
  PERFORM public.shop_admin_mutate(9900000000041,'arena-potion-basic','{"shared_key":"qa-shared-basic","daily_limit":10,"weekly_limit":12,"monthly_limit":15}',false,'QA group','qa-group-arena');
  PERFORM public.shop_admin_mutate(9900000000041,'guild-potion-basic','{"shared_key":"qa-shared-basic","daily_limit":10,"weekly_limit":12,"monthly_limit":15}',false,'QA group','qa-group-guild');
  FOR i IN 1..5 LOOP PERFORM public.shop_purchase(9900000000041,'arena-potion-basic',1,'qa-arena-'||i); PERFORM public.shop_purchase(9900000000041,'guild-potion-basic',1,'qa-guild-'||i); END LOOP;
  BEGIN PERFORM public.shop_purchase(9900000000041,'guild-potion-basic',1,'qa-shared-over'); RAISE EXCEPTION 'Shared cap bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.sold_out' THEN RAISE; END IF; END;
  SELECT count(*) INTO amount FROM public.shop_purchase_receipts WHERE telegram_id=9900000000041;
  PERFORM public.shop_admin_mutate(9900000000041,'arena-potion-basic','{}',true,'QA confirmed renewal','qa-admin-reset');
  PERFORM public.shop_admin_mutate(9900000000041,'arena-potion-basic','{}',true,'QA confirmed renewal','qa-admin-reset');
  used:=public.shop_stock_used(9900000000041,'guild-potion-basic',date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',clock_timestamp());
  IF used<>0 OR amount<>(SELECT count(*) FROM public.shop_purchase_receipts WHERE telegram_id=9900000000041) OR (SELECT count(*) FROM public.shop_admin_audit WHERE actor_id=9900000000041 AND request_id='qa-admin-reset')<>1 THEN RAISE EXCEPTION 'Reset lost history, failed shared renewal or duplicated audit'; END IF;
  PERFORM public.shop_admin_mutate(9900000000041,'arena-potion-basic','{"daily_limit":10,"weekly_limit":1,"monthly_limit":15}',false,'QA weekly cap','qa-week-cap');
  PERFORM public.shop_purchase(9900000000041,'arena-potion-basic',1,'qa-week-once');
  BEGIN PERFORM public.shop_purchase(9900000000041,'guild-potion-basic',1,'qa-week-over'); RAISE EXCEPTION 'Weekly cap bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.sold_out' THEN RAISE; END IF; END;
  PERFORM public.shop_admin_mutate(9900000000041,'arena-potion-basic','{"weekly_limit":12,"monthly_limit":1}',false,'QA monthly cap','qa-month-cap');
  BEGIN PERFORM public.shop_purchase(9900000000041,'guild-potion-basic',1,'qa-month-over'); RAISE EXCEPTION 'Monthly cap bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.sold_out' THEN RAISE; END IF; END;
  BEGIN PERFORM public.shop_admin_mutate(9900000000042,'potion-basic','{}',true,'Unauthorized QA','qa-not-admin'); RAISE EXCEPTION 'Admin access bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'shop.forbidden' THEN RAISE; END IF; END;
  IF has_function_privilege('anon','public.shop_purchase(bigint,text,integer,text)','EXECUTE') OR has_function_privilege('authenticated','public.shop_admin_mutate(bigint,text,jsonb,boolean,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Public privileged function access'; END IF;
  IF EXISTS(SELECT 1 FROM public.shop_products WHERE currency='gold' AND item_kind='gear' AND item_ref ~ '-(ur|lr)-' AND active) THEN RAISE EXCEPTION 'Rare repeatable gold gear'; END IF;
END $$;
ROLLBACK;