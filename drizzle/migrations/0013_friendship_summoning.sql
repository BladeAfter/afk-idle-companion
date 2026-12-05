CREATE TABLE public.friend_requests(sender_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),receiver_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(sender_id,receiver_id),CHECK(sender_id<>receiver_id));
GRANT ALL ON public.friend_requests TO service_role;
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX friend_requests_receiver_idx ON public.friend_requests(receiver_id,created_at DESC);
CREATE TABLE public.friendships(low_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),high_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(low_id,high_id),CHECK(low_id<high_id));
GRANT ALL ON public.friendships TO service_role;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
CREATE INDEX friendships_high_idx ON public.friendships(high_id);
CREATE TABLE public.friendship_wallets(telegram_id bigint PRIMARY KEY REFERENCES public.game_saves(telegram_id),hearts bigint NOT NULL DEFAULT 0 CHECK(hearts>=0),collected_day date,collected_today integer NOT NULL DEFAULT 0 CHECK(collected_today BETWEEN 0 AND 300));
GRANT ALL ON public.friendship_wallets TO service_role;
ALTER TABLE public.friendship_wallets ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.friendship_gifts(sender_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),receiver_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),day date NOT NULL,claimed boolean NOT NULL DEFAULT false,PRIMARY KEY(sender_id,receiver_id,day),CHECK(sender_id<>receiver_id));
GRANT ALL ON public.friendship_gifts TO service_role;
ALTER TABLE public.friendship_gifts ENABLE ROW LEVEL SECURITY;
CREATE INDEX friendship_gifts_receiver_idx ON public.friendship_gifts(receiver_id,day,claimed);
CREATE TABLE public.friendship_summons(telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),request_id uuid NOT NULL,count integer NOT NULL CHECK(count IN (1,10,100)),cost integer NOT NULL,hero_ids jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(telegram_id,request_id),CHECK(cost=count*100));
GRANT ALL ON public.friendship_summons TO service_role;
ALTER TABLE public.friendship_summons ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.friendship_action(p_user bigint,p_action text,p_target bigint DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_day date:=(now() AT TIME ZONE 'UTC')::date; v_n integer; v_balance bigint; v_collected integer; v_total integer:=0; v_gift record;
BEGIN
 IF p_action NOT IN ('request','accept','decline','cancel','remove','send','send_all','collect_all') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 IF p_target=p_user THEN RAISE EXCEPTION 'Self friendship'; END IF;
 IF p_action IN ('request','accept','decline','cancel','remove','send') AND p_target IS NULL THEN RAISE EXCEPTION 'Invalid target'; END IF;
 PERFORM 1 FROM game_saves WHERE telegram_id IN (p_user,p_target) ORDER BY telegram_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM game_saves WHERE telegram_id=p_user) THEN RAISE EXCEPTION 'Save not found'; END IF;
 INSERT INTO friendship_wallets(telegram_id) VALUES(p_user) ON CONFLICT DO NOTHING;
 IF p_action='request' THEN
  IF NOT EXISTS(SELECT 1 FROM game_saves WHERE telegram_id=p_target) THEN RAISE EXCEPTION 'Player not found'; END IF;
  IF EXISTS(SELECT 1 FROM friendships WHERE low_id=LEAST(p_user,p_target) AND high_id=GREATEST(p_user,p_target)) THEN RAISE EXCEPTION 'Already friends'; END IF;
  IF (SELECT count(*) FROM friendships WHERE low_id=p_user OR high_id=p_user)>=30 OR (SELECT count(*) FROM friendships WHERE low_id=p_target OR high_id=p_target)>=30 THEN RAISE EXCEPTION 'Friend limit'; END IF;
  IF (SELECT count(*) FROM friend_requests WHERE sender_id=p_user)>=30 THEN RAISE EXCEPTION 'Request limit'; END IF;
  INSERT INTO friend_requests(sender_id,receiver_id) VALUES(p_user,p_target) ON CONFLICT DO NOTHING;
 ELSIF p_action='accept' THEN
  IF NOT EXISTS(SELECT 1 FROM friend_requests WHERE sender_id=p_target AND receiver_id=p_user) THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF (SELECT count(*) FROM friendships WHERE low_id=p_user OR high_id=p_user)>=30 OR (SELECT count(*) FROM friendships WHERE low_id=p_target OR high_id=p_target)>=30 THEN RAISE EXCEPTION 'Friend limit'; END IF;
  INSERT INTO friendships(low_id,high_id) VALUES(LEAST(p_user,p_target),GREATEST(p_user,p_target)) ON CONFLICT DO NOTHING;
  DELETE FROM friend_requests WHERE (sender_id=p_user AND receiver_id=p_target) OR (sender_id=p_target AND receiver_id=p_user);
 ELSIF p_action='decline' THEN DELETE FROM friend_requests WHERE sender_id=p_target AND receiver_id=p_user;
 ELSIF p_action='cancel' THEN DELETE FROM friend_requests WHERE sender_id=p_user AND receiver_id=p_target;
 ELSIF p_action='remove' THEN DELETE FROM friendships WHERE low_id=LEAST(p_user,p_target) AND high_id=GREATEST(p_user,p_target);
 ELSIF p_action IN ('send','send_all') THEN
  IF p_action='send' AND NOT EXISTS(SELECT 1 FROM friendships WHERE low_id=LEAST(p_user,p_target) AND high_id=GREATEST(p_user,p_target)) THEN RAISE EXCEPTION 'Not friends'; END IF;
  INSERT INTO friendship_gifts(sender_id,receiver_id,day) SELECT p_user,CASE WHEN low_id=p_user THEN high_id ELSE low_id END,v_day FROM friendships WHERE (low_id=p_user OR high_id=p_user) AND (p_action='send_all' OR low_id=p_target OR high_id=p_target) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_n=ROW_COUNT; v_total:=v_n*10;
 ELSIF p_action='collect_all' THEN
  SELECT hearts,CASE WHEN collected_day=v_day THEN collected_today ELSE 0 END INTO v_balance,v_collected FROM friendship_wallets WHERE telegram_id=p_user FOR UPDATE;
  FOR v_gift IN SELECT sender_id FROM friendship_gifts WHERE receiver_id=p_user AND day=v_day AND NOT claimed ORDER BY sender_id LIMIT ((300-v_collected)/10) FOR UPDATE LOOP
   UPDATE friendship_gifts SET claimed=true WHERE receiver_id=p_user AND sender_id=v_gift.sender_id AND day=v_day;
   v_total:=v_total+10;
  END LOOP;
  UPDATE friendship_wallets SET hearts=hearts+v_total,collected_day=v_day,collected_today=v_collected+v_total WHERE telegram_id=p_user;
 END IF;
 SELECT hearts INTO v_balance FROM friendship_wallets WHERE telegram_id=p_user;
 RETURN jsonb_build_object('hearts',v_balance,'amount',v_total);
END $$;
REVOKE ALL ON FUNCTION public.friendship_action(bigint,text,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.friendship_action(bigint,text,bigint) TO service_role;
CREATE FUNCTION public.friendship_summon(p_user bigint,p_request uuid,p_count integer,p_heroes jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_save jsonb; v_wallet bigint; v_existing friendship_summons%ROWTYPE; v_id text; v_shards jsonb;
BEGIN
 IF p_count NOT IN (1,10,100) OR jsonb_typeof(p_heroes)<>'array' OR jsonb_array_length(p_heroes)<>p_count THEN RAISE EXCEPTION 'Invalid summon'; END IF;
 SELECT data INTO v_save FROM game_saves WHERE telegram_id=p_user FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Save not found'; END IF;
 INSERT INTO friendship_wallets(telegram_id) VALUES(p_user) ON CONFLICT DO NOTHING;
 SELECT hearts INTO v_wallet FROM friendship_wallets WHERE telegram_id=p_user FOR UPDATE;
 SELECT * INTO v_existing FROM friendship_summons WHERE telegram_id=p_user AND request_id=p_request;
 IF FOUND THEN
  IF v_existing.count<>p_count THEN RAISE EXCEPTION 'Request conflict'; END IF;
  RETURN jsonb_build_object('hearts',v_wallet,'data',v_save,'heroes',v_existing.hero_ids);
 END IF;
 IF v_wallet<p_count*100 THEN RAISE EXCEPTION 'Not enough hearts'; END IF;
 v_shards:=COALESCE(v_save->'shards','{}'::jsonb);
 FOR v_id IN SELECT jsonb_array_elements_text(p_heroes) LOOP
  IF v_id !~ '^[a-z0-9-]{1,64}$' THEN RAISE EXCEPTION 'Invalid hero'; END IF;
  v_shards:=jsonb_set(v_shards,ARRAY[v_id],to_jsonb(COALESCE((v_shards->>v_id)::integer,0)+10),true);
 END LOOP;
 v_save:=jsonb_set(v_save,'{shards}',v_shards,true);
 UPDATE friendship_wallets SET hearts=hearts-p_count*100 WHERE telegram_id=p_user RETURNING hearts INTO v_wallet;
 INSERT INTO friendship_summons(telegram_id,request_id,count,cost,hero_ids) VALUES(p_user,p_request,p_count,p_count*100,p_heroes);
 UPDATE game_saves SET data=v_save,updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 millisecond') WHERE telegram_id=p_user;
 RETURN jsonb_build_object('hearts',v_wallet,'data',v_save,'heroes',p_heroes);
END $$;
REVOKE ALL ON FUNCTION public.friendship_summon(bigint,uuid,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.friendship_summon(bigint,uuid,integer,jsonb) TO service_role;