CREATE TABLE public.hero_economy_config (id text PRIMARY KEY DEFAULT 'default', levels jsonb NOT NULL, potions jsonb NOT NULL, rewards jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.hero_economy_config TO service_role;
ALTER TABLE public.hero_economy_config ENABLE ROW LEVEL SECURITY;
INSERT INTO public.hero_economy_config (id,levels,potions,rewards) VALUES ('default','[{"level":1,"gold":100,"exp":50},{"level":10,"gold":800,"exp":400},{"level":20,"gold":2000,"exp":1000},{"level":40,"gold":6000,"exp":3000},{"level":60,"gold":15000,"exp":7500},{"level":80,"gold":35000,"exp":17500},{"level":100,"gold":75000,"exp":37500},{"level":150,"gold":250000,"exp":125000},{"level":200,"gold":600000,"exp":300000}]','[{"id":"basic","xp":100,"rarity":"n","quantity":20,"gems":200,"dailyLimit":10,"chapter":1},{"id":"medium","xp":500,"rarity":"r","quantity":20,"gems":900,"dailyLimit":8,"chapter":2},{"id":"advanced","xp":2500,"rarity":"sr","quantity":10,"gems":2000,"dailyLimit":5,"chapter":5},{"id":"superior","xp":5000,"rarity":"ssr","quantity":10,"gems":3800,"dailyLimit":4,"chapter":10},{"id":"legendary","xp":10000,"rarity":"ur","quantity":10,"gems":7200,"dailyLimit":3,"chapter":15},{"id":"divine","xp":50000,"rarity":"lr","quantity":5,"gems":17000,"dailyLimit":2,"chapter":25}]','{"campaign":{"base":100,"cap":10000},"miniboss":{"base":500,"cap":20000},"campaignBoss":{"base":1500,"cap":50000},"tower":{"base":200,"cap":15000},"towerBoss":{"base":2000,"cap":60000},"worldBoss":{"base":3000,"cap":50000},"guildBoss":{"base":2500,"cap":40000},"guildWarWin":{"base":5000,"cap":50000},"guildWarLoss":{"base":1500,"cap":15000},"arenaWin":{"base":300,"cap":5000},"expDungeon":{"base":1000,"cap":100000},"event":{"base":5000,"cap":150000}}');
CREATE TABLE public.hero_xp_reward_receipts (source text NOT NULL, source_id uuid NOT NULL, telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id), day date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date), xp bigint NOT NULL, PRIMARY KEY(source,source_id));
GRANT ALL ON public.hero_xp_reward_receipts TO service_role;
ALTER TABLE public.hero_xp_reward_receipts ENABLE ROW LEVEL SECURITY;
CREATE INDEX hero_xp_reward_daily_idx ON public.hero_xp_reward_receipts(telegram_id,source,day);
ALTER TABLE public.guild_wars ADD COLUMN hero_xp_participation numeric NOT NULL DEFAULT 0;
ALTER TABLE public.guild_boss_hits ADD COLUMN hero_xp_participation numeric NOT NULL DEFAULT 0;
CREATE FUNCTION public.award_hero_potions(p_user bigint,p_source text,p_id uuid,p_activity text,p_tier integer,p_participation numeric) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_data jsonb; v_config jsonb; v_inventory jsonb; v_xp bigint; v_remaining bigint; v_count bigint; v_unit bigint; v_key text; v_day date := (now() AT TIME ZONE 'UTC')::date;
BEGIN
 SELECT data INTO v_data FROM public.game_saves WHERE telegram_id=p_user FOR UPDATE;
 IF v_data IS NULL THEN RAISE EXCEPTION 'PLAYER_NOT_FOUND'; END IF;
 IF EXISTS(SELECT 1 FROM public.hero_xp_reward_receipts WHERE source=p_source AND source_id=p_id) THEN RETURN 0; END IF;
 SELECT rewards->p_activity INTO v_config FROM public.hero_economy_config WHERE id='default';
 IF v_config IS NULL THEN RAISE EXCEPTION 'XP_CONFIG_MISSING'; END IF;
 v_xp := floor(LEAST((v_config->>'cap')::numeric,(v_config->>'base')::numeric*(1+0.1*GREATEST(0,p_tier-1)))*LEAST(1,GREATEST(0,p_participation))/100)*100;
 IF p_source='arena' AND (SELECT count(*) FROM public.hero_xp_reward_receipts WHERE telegram_id=p_user AND source='arena' AND day=v_day AND xp>0)>=100 THEN v_xp:=0; END IF;
 INSERT INTO public.hero_xp_reward_receipts(source,source_id,telegram_id,day,xp) VALUES(p_source,p_id,p_user,v_day,v_xp);
 v_inventory:=COALESCE(v_data->'potionInv','{}'::jsonb); v_remaining:=v_xp;
 FOR v_key,v_unit IN SELECT * FROM (VALUES('divine',50000::bigint),('legendary',10000),('superior',5000),('advanced',2500),('medium',500),('basic',100)) AS units(id,xp) LOOP
  v_count:=v_remaining/v_unit;
  IF v_count>0 THEN v_inventory:=jsonb_set(v_inventory,ARRAY[v_key],to_jsonb(COALESCE((v_inventory->>v_key)::bigint,0)+v_count),true);v_remaining:=v_remaining%v_unit;END IF;
 END LOOP;
 UPDATE public.game_saves SET data=jsonb_set(data,'{potionInv}',v_inventory,true),updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond') WHERE telegram_id=p_user;
 RETURN v_xp;
END $$;
REVOKE ALL ON FUNCTION public.award_hero_potions(bigint,text,uuid,text,integer,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.award_hero_potions(bigint,text,uuid,text,integer,numeric) TO service_role;
CREATE FUNCTION public.arena_hero_xp_reward() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NEW.attacker_win THEN PERFORM public.award_hero_potions(NEW.attacker_id,'arena',NEW.id,'arenaWin',GREATEST(1,NEW.defender_rating/1000),1);END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.arena_hero_xp_reward() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER arena_hero_xp_after_battle AFTER INSERT ON public.arena_battles FOR EACH ROW EXECUTE FUNCTION public.arena_hero_xp_reward();
CREATE FUNCTION public.guild_hero_xp_reward() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_tier integer;v_activity text;
BEGIN
 IF NEW.hero_xp_participation<=0 THEN RETURN NEW; END IF;
 SELECT GREATEST(1,(COALESCE((data->>'stage')::integer,1)-1)/10+1) INTO v_tier FROM public.game_saves WHERE telegram_id=NEW.telegram_id;
 IF TG_TABLE_NAME='guild_wars' THEN v_activity:=CASE WHEN NEW.win THEN 'guildWarWin' ELSE 'guildWarLoss' END; ELSE v_activity:='guildBoss'; END IF;
 PERFORM public.award_hero_potions(NEW.telegram_id,TG_TABLE_NAME,NEW.id,v_activity,COALESCE(v_tier,1),NEW.hero_xp_participation);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guild_hero_xp_reward() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guild_war_hero_xp AFTER UPDATE OF hero_xp_participation ON public.guild_wars FOR EACH ROW EXECUTE FUNCTION public.guild_hero_xp_reward();
CREATE TRIGGER guild_boss_hero_xp AFTER UPDATE OF hero_xp_participation ON public.guild_boss_hits FOR EACH ROW EXECUTE FUNCTION public.guild_hero_xp_reward();
CREATE FUNCTION public.record_guild_war_with_xp(p_telegram_id bigint,p_opponent uuid,p_win boolean,p_participation numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_result jsonb;v_id uuid;
BEGIN
 v_result:=public.record_guild_war(p_telegram_id,p_opponent,p_win);
 SELECT id INTO v_id FROM public.guild_wars WHERE telegram_id=p_telegram_id ORDER BY created_at DESC,id DESC LIMIT 1;
 UPDATE public.guild_wars SET hero_xp_participation=LEAST(1,GREATEST(0,p_participation)) WHERE id=v_id;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.record_guild_war_with_xp(bigint,uuid,boolean,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_guild_war_with_xp(bigint,uuid,boolean,numeric) TO service_role;
CREATE FUNCTION public.record_guild_boss_hit_with_xp(p_telegram_id bigint,p_damage bigint,p_participation numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_result jsonb;v_id uuid;
BEGIN
 v_result:=public.record_guild_boss_hit(p_telegram_id,p_damage);
 SELECT id INTO v_id FROM public.guild_boss_hits WHERE telegram_id=p_telegram_id ORDER BY created_at DESC,id DESC LIMIT 1;
 UPDATE public.guild_boss_hits SET hero_xp_participation=CASE WHEN p_damage>0 THEN LEAST(1,GREATEST(0,p_participation)) ELSE 0 END WHERE id=v_id;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.record_guild_boss_hit_with_xp(bigint,bigint,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_guild_boss_hit_with_xp(bigint,bigint,numeric) TO service_role;