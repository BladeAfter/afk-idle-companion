CREATE OR REPLACE FUNCTION public.record_diamond_accounting(p_telegram_id bigint, p_bucket text, p_amount bigint, p_source text, p_request_id text, p_meta jsonb DEFAULT '{}'::jsonb)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_cfg public.diamond_economy_config%ROWTYPE;
  v_withdrawable_delta bigint := 0;
  v_acc public.diamond_accounts%ROWTYPE;
  v_consume_non_w bigint := 0;
  v_consume_w bigint := 0;
BEGIN
  IF p_amount = 0 THEN RETURN false; END IF;
  SELECT * INTO v_cfg FROM public.diamond_economy_config WHERE id = 'default';
  INSERT INTO public.diamond_accounts (telegram_id) VALUES (p_telegram_id) ON CONFLICT (telegram_id) DO NOTHING;
  SELECT * INTO v_acc FROM public.diamond_accounts WHERE telegram_id = p_telegram_id FOR UPDATE;

  IF p_bucket IN ('purchased', 'campaign') THEN
    v_withdrawable_delta := GREATEST(0, p_amount);
  ELSIF p_bucket IN ('free', 'mining') THEN
    v_withdrawable_delta := CASE WHEN COALESCE(v_cfg.free_diamonds_withdrawable, false) THEN GREATEST(0, p_amount) ELSE 0 END;
  ELSIF p_bucket = 'withdrawal' THEN
    v_withdrawable_delta := -ABS(p_amount);
  END IF;

  BEGIN
    INSERT INTO public.diamond_ledger (telegram_id, bucket, amount, withdrawable_delta, source, request_id, meta)
    VALUES (p_telegram_id, p_bucket, p_amount, v_withdrawable_delta, p_source, p_request_id, COALESCE(p_meta, '{}'::jsonb));
  EXCEPTION WHEN unique_violation THEN
    RETURN false;
  END;

  IF p_bucket = 'purchased' AND p_amount > 0 THEN
    UPDATE public.diamond_accounts SET purchased_diamonds = purchased_diamonds + p_amount,
      withdrawable_diamonds = withdrawable_diamonds + p_amount, updated_at = now() WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'mining' AND p_amount > 0 THEN
    UPDATE public.diamond_accounts SET mined_diamonds = mined_diamonds + p_amount,
      withdrawable_diamonds = withdrawable_diamonds + v_withdrawable_delta,
      non_withdrawable_balance = non_withdrawable_balance + CASE WHEN v_withdrawable_delta = 0 THEN p_amount ELSE 0 END,
      updated_at = now() WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'campaign' AND p_amount > 0 THEN
    UPDATE public.diamond_accounts SET campaign_diamonds = campaign_diamonds + p_amount,
      withdrawable_diamonds = withdrawable_diamonds + p_amount, updated_at = now() WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'free' AND p_amount > 0 THEN
    UPDATE public.diamond_accounts SET free_earned_diamonds = free_earned_diamonds + p_amount,
      withdrawable_diamonds = withdrawable_diamonds + v_withdrawable_delta,
      non_withdrawable_balance = non_withdrawable_balance + CASE WHEN v_withdrawable_delta = 0 THEN p_amount ELSE 0 END,
      updated_at = now() WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'spend' THEN
    v_consume_non_w := LEAST(v_acc.non_withdrawable_balance, ABS(p_amount));
    v_consume_w := LEAST(v_acc.withdrawable_diamonds, ABS(p_amount) - v_consume_non_w);
    UPDATE public.diamond_accounts SET
      non_withdrawable_balance = GREATEST(0, non_withdrawable_balance - v_consume_non_w),
      withdrawable_diamonds = GREATEST(0, withdrawable_diamonds - v_consume_w),
      total_spent_diamonds = total_spent_diamonds + ABS(p_amount), updated_at = now()
    WHERE telegram_id = p_telegram_id;
  ELSIF p_bucket = 'withdrawal' THEN
    UPDATE public.diamond_accounts SET withdrawable_diamonds = GREATEST(0, withdrawable_diamonds - ABS(p_amount)), updated_at = now()
    WHERE telegram_id = p_telegram_id;
  END IF;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.wallet_request_withdrawal(p_telegram_id bigint, p_request_id text, p_gems bigint, p_destination text, p_reference text, p_proof_payload text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_existing public.wallet_transactions;
  v_wallet public.player_wallets;
  v_save jsonb;
  v_balance bigint;
  v_w bigint := 0;
  v_gross bigint;
  v_fee bigint;
  v_tx_id uuid;
BEGIN
  IF p_gems < 5000 THEN RAISE EXCEPTION 'MIN_WITHDRAWAL'; END IF;
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF p_destination !~ '^UQ[A-Za-z0-9_-]{46}$' THEN RAISE EXCEPTION 'INVALID_DESTINATION'; END IF;
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  SELECT * INTO v_existing FROM public.wallet_transactions WHERE telegram_id = p_telegram_id AND request_id = p_request_id;
  IF FOUND THEN
    IF v_existing.gems <> p_gems OR v_existing.kind <> 'withdrawal' OR v_existing.destination <> p_destination THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
    RETURN jsonb_build_object('save', v_save, 'id', v_existing.id);
  END IF;
  SELECT * INTO v_wallet FROM public.player_wallets WHERE telegram_id = p_telegram_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'WALLET_NOT_LINKED'; END IF;
  IF v_wallet.status = 'conflict' THEN RAISE EXCEPTION 'WALLET_CONFLICT'; END IF;
  IF v_wallet.status <> 'verified' OR v_wallet.address_display <> p_destination THEN RAISE EXCEPTION 'WALLET_SESSION_MISMATCH'; END IF;
  IF v_wallet.withdrawal_locked_until > now() THEN RAISE EXCEPTION 'WALLET_WITHDRAWAL_LOCKED'; END IF;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_balance := COALESCE((v_save->>'diamonds')::bigint, 0);
  IF v_balance < p_gems THEN RAISE EXCEPTION 'INSUFFICIENT_DIAMONDS'; END IF;
  SELECT COALESCE(withdrawable_diamonds, 0) INTO v_w FROM public.diamond_accounts WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF LEAST(v_balance, COALESCE(v_w, 0)) < p_gems THEN RAISE EXCEPTION 'NON_WITHDRAWABLE_DIAMONDS'; END IF;
  IF NOT public.wallet_consume_proof(p_proof_payload, p_telegram_id) THEN RAISE EXCEPTION 'WALLET_PROOF_CONSUMED'; END IF;
  v_gross := p_gems * 100000;
  v_fee := v_gross / 10;
  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(v_balance - p_gems), true);
  v_save := jsonb_set(v_save, '{walletNet}', to_jsonb(COALESCE((v_save->>'walletNet')::bigint, 0) - p_gems), true);
  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = p_telegram_id;
  INSERT INTO public.wallet_transactions (telegram_id, kind, gems, gross_nano, fee_nano, net_nano, reference, request_id, destination, network, proof_verified_at)
  VALUES (p_telegram_id, 'withdrawal', p_gems, v_gross, v_fee, v_gross - v_fee, p_reference, p_request_id, p_destination, '-239', now())
  RETURNING id INTO v_tx_id;
  INSERT INTO public.wallet_withdrawal_events(transaction_id, actor_telegram_id, action, to_status, details)
  VALUES (v_tx_id, p_telegram_id, 'requested', 'pending', jsonb_build_object('destination', p_destination, 'gems', p_gems, 'grossNano', v_gross, 'feeNano', v_fee, 'netNano', v_gross-v_fee));
  PERFORM public.record_diamond_accounting(p_telegram_id, 'withdrawal', -p_gems, 'ton_withdrawal', p_request_id, jsonb_build_object('reference', p_reference));
  RETURN jsonb_build_object('save', v_save, 'id', v_tx_id);
END $function$;

UPDATE public.diamond_accounts a SET
  withdrawable_diamonds = a.withdrawable_diamonds + LEAST(a.non_withdrawable_balance, c.total),
  non_withdrawable_balance = a.non_withdrawable_balance - LEAST(a.non_withdrawable_balance, c.total),
  updated_at = now()
FROM (SELECT telegram_id, SUM(amount) total FROM public.diamond_ledger WHERE bucket = 'campaign' AND amount > 0 AND withdrawable_delta = 0 GROUP BY 1) c
WHERE a.telegram_id = c.telegram_id;
UPDATE public.diamond_ledger SET withdrawable_delta = amount WHERE bucket = 'campaign' AND amount > 0 AND withdrawable_delta = 0;