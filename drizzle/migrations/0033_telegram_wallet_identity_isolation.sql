CREATE TABLE public.player_wallets (
  telegram_id bigint PRIMARY KEY REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  address_raw text NOT NULL CHECK (address_raw ~ '^0:[0-9a-f]{64}$'),
  address_display text NOT NULL CHECK (address_display ~ '^UQ[A-Za-z0-9_-]{46}$'),
  network text NOT NULL DEFAULT '-239' CHECK (network = '-239'),
  status text NOT NULL DEFAULT 'verified' CHECK (status IN ('verified','conflict')),
  linked_at timestamptz NOT NULL DEFAULT now(),
  changed_at timestamptz NOT NULL DEFAULT now(),
  last_verified_at timestamptz NOT NULL DEFAULT now(),
  withdrawal_locked_until timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
GRANT ALL ON public.player_wallets TO service_role;
ALTER TABLE public.player_wallets ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX player_wallets_verified_address_key ON public.player_wallets(address_raw) WHERE status = 'verified';
CREATE INDEX player_wallets_conflict_idx ON public.player_wallets(status) WHERE status = 'conflict';

CREATE TABLE public.wallet_link_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  actor_telegram_id bigint NOT NULL,
  action text NOT NULL CHECK (action IN ('linked','changed','verified','conflict')),
  previous_address_raw text,
  address_raw text NOT NULL,
  request_id text NOT NULL UNIQUE,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.wallet_link_events TO service_role;
ALTER TABLE public.wallet_link_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX wallet_link_events_player_idx ON public.wallet_link_events(telegram_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.wallet_session_status(p_telegram_id bigint, p_session_raw text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_wallet public.player_wallets;
BEGIN
  SELECT * INTO v_wallet FROM public.player_wallets WHERE telegram_id = p_telegram_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status','none','sessionMatches',false,'withdrawalLockedUntil',NULL,'linkedAt',NULL,'changedAt',NULL);
  END IF;
  RETURN jsonb_build_object(
    'status',v_wallet.status,
    'sessionMatches',v_wallet.status = 'verified' AND p_session_raw IS NOT NULL AND p_session_raw = v_wallet.address_raw,
    'withdrawalLockedUntil',v_wallet.withdrawal_locked_until,
    'linkedAt',v_wallet.linked_at,
    'changedAt',v_wallet.changed_at
  );
END $$;
REVOKE ALL ON FUNCTION public.wallet_session_status(bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_session_status(bigint,text) TO service_role;

CREATE OR REPLACE FUNCTION public.wallet_authorized_address(p_telegram_id bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_wallet public.player_wallets;
BEGIN
  SELECT * INTO v_wallet FROM public.player_wallets WHERE telegram_id = p_telegram_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'WALLET_NOT_LINKED'; END IF;
  IF v_wallet.status = 'conflict' THEN RAISE EXCEPTION 'WALLET_CONFLICT'; END IF;
  IF v_wallet.status <> 'verified' THEN RAISE EXCEPTION 'WALLET_NOT_VERIFIED'; END IF;
  RETURN jsonb_build_object('raw',v_wallet.address_raw,'display',v_wallet.address_display,'withdrawalLockedUntil',v_wallet.withdrawal_locked_until);
END $$;
REVOKE ALL ON FUNCTION public.wallet_authorized_address(bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_authorized_address(bigint) TO service_role;

CREATE OR REPLACE FUNCTION public.wallet_link_wallet(p_telegram_id bigint,p_address_raw text,p_address_display text,p_proof_payload text,p_request_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_wallet public.player_wallets;
  v_event public.wallet_link_events;
  v_previous text;
  v_action text;
BEGIN
  IF p_request_id !~ '^[a-zA-Z0-9-]{8,80}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF p_address_raw !~ '^0:[0-9a-f]{64}$' OR p_address_display !~ '^UQ[A-Za-z0-9_-]{46}$' THEN RAISE EXCEPTION 'WALLET_INCOMPATIBLE'; END IF;
  SELECT * INTO v_event FROM public.wallet_link_events WHERE request_id = p_request_id;
  IF FOUND THEN
    IF v_event.telegram_id <> p_telegram_id OR v_event.address_raw <> p_address_raw THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
    RETURN public.wallet_session_status(p_telegram_id,p_address_raw);
  END IF;
  PERFORM 1 FROM public.game_saves WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SAVE_NOT_FOUND'; END IF;
  IF NOT public.wallet_consume_proof(p_proof_payload,p_telegram_id) THEN RAISE EXCEPTION 'WALLET_PROOF_CONSUMED'; END IF;
  IF EXISTS (SELECT 1 FROM public.player_wallets WHERE address_raw = p_address_raw AND status = 'verified' AND telegram_id <> p_telegram_id) THEN
    RAISE EXCEPTION 'WALLET_ALREADY_LINKED';
  END IF;
  SELECT * INTO v_wallet FROM public.player_wallets WHERE telegram_id = p_telegram_id FOR UPDATE;
  v_previous := v_wallet.address_raw;
  IF FOUND AND v_wallet.address_raw = p_address_raw AND v_wallet.status = 'verified' THEN
    UPDATE public.player_wallets SET address_display = p_address_display,last_verified_at = now() WHERE telegram_id = p_telegram_id;
    v_action := 'verified';
  ELSE
    v_action := CASE WHEN FOUND THEN 'changed' ELSE 'linked' END;
    INSERT INTO public.player_wallets(telegram_id,address_raw,address_display,linked_at,changed_at,last_verified_at,withdrawal_locked_until,status)
    VALUES(p_telegram_id,p_address_raw,p_address_display,now(),now(),now(),now()+interval '24 hours','verified')
    ON CONFLICT (telegram_id) DO UPDATE SET
      address_raw=EXCLUDED.address_raw,address_display=EXCLUDED.address_display,changed_at=now(),last_verified_at=now(),
      withdrawal_locked_until=now()+interval '24 hours',status='verified';
  END IF;
  INSERT INTO public.wallet_link_events(telegram_id,actor_telegram_id,action,previous_address_raw,address_raw,request_id,details)
  VALUES(p_telegram_id,p_telegram_id,v_action,v_previous,p_address_raw,p_request_id,jsonb_build_object('network','-239','withdrawalLockHours',24));
  RETURN public.wallet_session_status(p_telegram_id,p_address_raw);
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'WALLET_ALREADY_LINKED';
END $$;
REVOKE ALL ON FUNCTION public.wallet_link_wallet(bigint,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_link_wallet(bigint,text,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.wallet_request_withdrawal(p_telegram_id bigint, p_request_id text, p_gems bigint, p_destination text, p_reference text, p_proof_payload text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_existing public.wallet_transactions;
  v_wallet public.player_wallets;
  v_save jsonb;
  v_balance bigint;
  v_non_w bigint := 0;
  v_free_allowed boolean := false;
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
  SELECT COALESCE(free_diamonds_withdrawable, false) INTO v_free_allowed FROM public.diamond_economy_config WHERE id = 'default';
  SELECT COALESCE(non_withdrawable_balance, 0) INTO v_non_w FROM public.diamond_accounts WHERE telegram_id = p_telegram_id;
  IF NOT v_free_allowed AND (v_balance - v_non_w) < p_gems THEN RAISE EXCEPTION 'NON_WITHDRAWABLE_DIAMONDS'; END IF;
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
END $$;
REVOKE ALL ON FUNCTION public.wallet_request_withdrawal(bigint,text,bigint,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_request_withdrawal(bigint,text,bigint,text,text,text) TO service_role;