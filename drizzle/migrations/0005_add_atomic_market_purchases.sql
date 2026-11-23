CREATE OR REPLACE FUNCTION public.purchase_market_offer(
  p_telegram_id bigint,
  p_offer_id text,
  p_quantity integer,
  p_request_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_save jsonb;
  v_existing jsonb;
  v_history jsonb;
  v_cost integer;
  v_gold integer := 0;
  v_energy integer := 0;
  v_total integer;
  v_diamonds bigint;
BEGIN
  IF p_quantity < 1 OR p_quantity > 99 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  CASE p_offer_id
    WHEN 'gold-100k' THEN v_cost := 100; v_gold := 100000;
    WHEN 'gold-1200k' THEN v_cost := 1000; v_gold := 1200000;
    WHEN 'energy-60' THEN v_cost := 50; v_energy := 60;
    WHEN 'energy-240' THEN v_cost := 180; v_energy := 240;
    ELSE RAISE EXCEPTION 'INVALID_OFFER';
  END CASE;
  v_total := v_cost * p_quantity;

  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_history := COALESCE(v_save->'marketHistory', '[]'::jsonb);
  SELECT entry INTO v_existing FROM jsonb_array_elements(v_history) AS entry WHERE entry->>'requestId' = p_request_id LIMIT 1;
  IF FOUND THEN
    IF v_existing->>'offerId' IS DISTINCT FROM p_offer_id OR (v_existing->>'quantity')::integer IS DISTINCT FROM p_quantity THEN
      RAISE EXCEPTION 'REQUEST_CONFLICT';
    END IF;
    RETURN v_save;
  END IF;

  v_diamonds := COALESCE((v_save->>'diamonds')::bigint, 0);
  IF v_diamonds < v_total THEN RAISE EXCEPTION 'INSUFFICIENT_DIAMONDS'; END IF;
  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(v_diamonds - v_total), true);
  IF v_gold > 0 THEN
    v_save := jsonb_set(v_save, '{gold}', to_jsonb(COALESCE((v_save->>'gold')::bigint, 0) + v_gold::bigint * p_quantity), true);
  END IF;
  IF v_energy > 0 THEN
    v_save := jsonb_set(v_save, '{energy}', to_jsonb(LEAST(480, COALESCE((v_save->>'energy')::integer, 0) + v_energy * p_quantity)), true);
  END IF;
  v_save := jsonb_set(v_save, '{marketHistory}', (
    SELECT COALESCE(jsonb_agg(entry), '[]'::jsonb) FROM (
      SELECT entry FROM jsonb_array_elements(v_history) AS entry LIMIT 99
    ) old_entries
  ), true);
  v_save := jsonb_set(v_save, '{marketHistory}', COALESCE(v_save->'marketHistory', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'requestId', p_request_id, 'offerId', p_offer_id, 'quantity', p_quantity,
    'diamonds', v_total, 'gold', v_gold * p_quantity, 'energy', v_energy * p_quantity, 'at', now()
  )), true);
  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  RETURN v_save;
END;
$$;

REVOKE ALL ON FUNCTION public.purchase_market_offer(bigint, text, integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.purchase_market_offer(bigint, text, integer, text) FROM anon;
REVOKE ALL ON FUNCTION public.purchase_market_offer(bigint, text, integer, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_market_offer(bigint, text, integer, text) TO service_role;