-- Run against Cloud as a privileged integration test. Everything is rolled back.
BEGIN;
INSERT INTO public.game_saves(telegram_id,player_name,data)
SELECT -910005000-n,'friendship-atomic-test','{"diamonds":77,"shards":{},"stats":{"summons":9}}'::jsonb
FROM generate_series(0,31) n;
DO $$ DECLARE r jsonb; blocked boolean:=false; BEGIN
 BEGIN PERFORM public.friendship_action(-910005000,'request',-910005000); EXCEPTION WHEN OTHERS THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Self friendship accepted'; END IF;
 PERFORM public.friendship_action(-910005001,'request',-910005000);
 PERFORM public.friendship_action(-910005000,'accept',-910005001);
 r:=public.friendship_action(-910005001,'send',-910005000);
 IF (r->>'amount')::integer<>10 OR (r->>'hearts')::integer<>0 THEN RAISE EXCEPTION 'Gift must be 10 without sender debit'; END IF;
 r:=public.friendship_action(-910005001,'send_all');
 IF (r->>'amount')::integer<>0 THEN RAISE EXCEPTION 'Gift duplicated'; END IF;
 r:=public.friendship_action(-910005000,'collect_all');
 r:=public.friendship_action(-910005000,'collect_all');
 IF (r->>'hearts')::integer<>10 OR (r->>'amount')::integer<>0 THEN RAISE EXCEPTION 'Collection duplicated'; END IF;
END $$;
INSERT INTO public.friendships(low_id,high_id) SELECT -910005000-n,-910005000 FROM generate_series(2,30) n;
INSERT INTO public.friendship_gifts(sender_id,receiver_id,day) SELECT -910005000-n,-910005000,(now() AT TIME ZONE 'UTC')::date FROM generate_series(2,30) n;
DO $$ DECLARE r jsonb; blocked boolean:=false; BEGIN
 BEGIN PERFORM public.friendship_action(-910005000,'request',-910005031); EXCEPTION WHEN OTHERS THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION '30 friend limit not enforced'; END IF;
 r:=public.friendship_action(-910005000,'collect_all');
 IF (r->>'hearts')::integer<>300 THEN RAISE EXCEPTION 'Daily 300 rule failed'; END IF;
 UPDATE public.friendship_wallets SET collected_day=((now() AT TIME ZONE 'UTC')::date-1),collected_today=300,hearts=10000 WHERE telegram_id=-910005000;
 UPDATE public.friendship_gifts SET claimed=false WHERE receiver_id=-910005000;
 r:=public.friendship_action(-910005000,'collect_all');
 IF (r->>'hearts')::integer<>10300 THEN RAISE EXCEPTION 'Reset/accumulation failed'; END IF;
 r:=public.friendship_summon(-910005000,'00000000-0000-4000-8000-000000000002',1,'["bc-asta"]');
 r:=public.friendship_summon(-910005000,'00000000-0000-4000-8000-000000000002',1,'["bc-yuno"]');
 IF (r->>'hearts')::integer<>10200 OR r->'heroes'<>'["bc-asta"]'::jsonb OR (r->'data'->'shards'->>'bc-asta')::integer<>10 THEN RAISE EXCEPTION 'Summon charged/delivered twice'; END IF;
 IF (r->'data'->>'diamonds')::integer<>77 OR (r->'data'->'stats'->>'summons')::integer<>9 THEN RAISE EXCEPTION 'Heroic progression changed'; END IF;
END $$;
ROLLBACK;