CREATE OR REPLACE FUNCTION public.wallet_request_withdrawal(p_telegram_id bigint, p_request_id text, p_gems bigint, p_destination text, p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_existing public.wallet_transactions; v_save jsonb; v_balance bigint; v_gross bigint; v_fee bigint; v_id uuid;
BEGIN
  IF p_gems < 5000 THEN RAISE EXCEPTION 'MIN_WITHDRAWAL'; END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  SELECT * INTO v_existing FROM public.wallet_transactions WHERE telegram_id = p_telegram_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_existing.gems <> p_gems OR v_existing.kind <> 'withdrawal' THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
    RETURN jsonb_build_object('save', v_save, 'id', v_existing.id);
  END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_balance := COALESCE((v_save->>'diamonds')::bigint, 0);
  IF v_balance < p_gems THEN RAISE EXCEPTION 'INSUFFICIENT_DIAMONDS'; END IF;
  v_gross := p_gems * 100000;
  v_fee := v_gross / 10;
  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(v_balance - p_gems), true);
  v_save := jsonb_set(v_save, '{walletNet}', to_jsonb(COALESCE((v_save->>'walletNet')::bigint, 0) - p_gems), true);
  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  INSERT INTO public.wallet_transactions (telegram_id, kind, gems, gross_nano, fee_nano, net_nano, reference, request_id, destination)
  VALUES (p_telegram_id, 'withdrawal', p_gems, v_gross, v_fee, v_gross - v_fee, p_reference, p_request_id, p_destination)
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('save', v_save, 'id', v_id);
END $$;
REVOKE ALL ON FUNCTION public.wallet_request_withdrawal(bigint, text, bigint, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_request_withdrawal(bigint, text, bigint, text, text) TO service_role;