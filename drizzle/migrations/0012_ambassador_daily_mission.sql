CREATE TABLE public.ambassador_claims (
 telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id),
 day date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
 gold integer NOT NULL DEFAULT 2000 CHECK (gold = 2000),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (telegram_id, day)
);
GRANT ALL ON public.ambassador_claims TO service_role;
ALTER TABLE public.ambassador_claims ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.claim_ambassador_daily(p_telegram_id bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 v_day date := (now() AT TIME ZONE 'UTC')::date;
 v_data jsonb;
 v_before bigint;
 v_history jsonb;
 v_id text := gen_random_uuid()::text;
 v_inserted bigint;
BEGIN
 SELECT data INTO v_data FROM public.game_saves WHERE telegram_id=p_telegram_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Save not found'; END IF;
 INSERT INTO public.ambassador_claims(telegram_id,day) VALUES(p_telegram_id,v_day) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS v_inserted = ROW_COUNT;
 IF v_inserted=0 THEN RETURN jsonb_build_object('claimed',true,'credited',false,'data',v_data); END IF;
 v_before := COALESCE((v_data->>'gold')::bigint,0);
 IF v_before < 0 OR v_before > 9007199254738991 THEN RAISE EXCEPTION 'Invalid balance'; END IF;
 v_history := COALESCE(v_data->'virtualCurrencyHistory','[]'::jsonb) || jsonb_build_array(jsonb_build_object('id',v_id||':gold','at',now(),'currency','gold','before',v_before,'after',v_before+2000,'delta',2000,'source','save_snapshot'));
 SELECT COALESCE(jsonb_agg(value ORDER BY ordinal),'[]'::jsonb) INTO v_history FROM jsonb_array_elements(v_history) WITH ORDINALITY AS e(value,ordinal) WHERE ordinal > jsonb_array_length(v_history)-200;
 v_data := jsonb_set(v_data,'{gold}',to_jsonb(v_before+2000),true);
 v_data := jsonb_set(v_data,'{virtualCurrencyHistory}',v_history,true);
 v_data := jsonb_set(v_data,'{questsClaimed}',COALESCE(v_data->'questsClaimed','[]'::jsonb) || jsonb_build_array('daily:'||v_day::text||':daily-ambassador'),true);
 UPDATE public.game_saves SET data=v_data,updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 millisecond') WHERE telegram_id=p_telegram_id;
 RETURN jsonb_build_object('claimed',true,'credited',true,'data',v_data);
END; $$;
REVOKE ALL ON FUNCTION public.claim_ambassador_daily(bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ambassador_daily(bigint) TO service_role;