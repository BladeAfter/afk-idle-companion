CREATE TABLE public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('deposit','withdrawal')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','failed')),
  gems bigint NOT NULL CHECK (gems > 0),
  gross_nano bigint NOT NULL CHECK (gross_nano > 0),
  fee_nano bigint NOT NULL DEFAULT 0 CHECK (fee_nano >= 0),
  net_nano bigint NOT NULL CHECK (net_nano > 0),
  reference text NOT NULL UNIQUE,
  request_id text NOT NULL,
  destination text,
  tx_hash text UNIQUE,
  send_seqno integer,
  send_valid_until timestamptz,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (telegram_id, request_id)
);
CREATE INDEX wallet_transactions_player_idx ON public.wallet_transactions (telegram_id, created_at DESC);
CREATE INDEX wallet_transactions_pending_idx ON public.wallet_transactions (kind, status) WHERE status = 'pending';
GRANT ALL ON public.wallet_transactions TO service_role;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
-- No client policies: only server functions (after Telegram verification) touch this table.

-- Credits a verified on-chain deposit exactly once and bumps walletNet so stale client saves cannot erase it.
CREATE OR REPLACE FUNCTION public.wallet_confirm_deposit(p_reference text, p_tx_hash text, p_received_nano bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_tx public.wallet_transactions; v_save jsonb;
BEGIN
  SELECT * INTO v_tx FROM public.wallet_transactions WHERE reference = p_reference AND kind = 'deposit' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'TX_NOT_FOUND'; END IF;
  IF v_tx.status = 'confirmed' THEN RETURN NULL; END IF;
  IF p_received_nano < v_tx.gross_nano THEN RAISE EXCEPTION 'AMOUNT_TOO_LOW'; END IF;
  IF EXISTS (SELECT 1 FROM public.wallet_transactions WHERE tx_hash = p_tx_hash) THEN RAISE EXCEPTION 'TX_ALREADY_USED'; END IF;
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = v_tx.telegram_id FOR UPDATE;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(COALESCE((v_save->>'diamonds')::bigint, 0) + v_tx.gems), true);
  v_save := jsonb_set(v_save, '{walletNet}', to_jsonb(COALESCE((v_save->>'walletNet')::bigint, 0) + v_tx.gems), true);
  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = v_tx.telegram_id;
  UPDATE public.wallet_transactions SET status = 'confirmed', tx_hash = p_tx_hash, updated_at = now() WHERE id = v_tx.id;
  RETURN v_save;
END $$;

-- Reserves gems atomically for a withdrawal; repeating the same request id returns the same row.
CREATE OR REPLACE FUNCTION public.wallet_request_withdrawal(p_telegram_id bigint, p_request_id text, p_gems bigint, p_destination text, p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_existing public.wallet_transactions; v_save jsonb; v_balance bigint; v_gross bigint; v_fee bigint;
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
  RETURNING id INTO v_existing.id;
  RETURN jsonb_build_object('save', v_save, 'id', v_existing.id);
END $$;

-- Marks a withdrawal failed and returns the reserved gems exactly once.
CREATE OR REPLACE FUNCTION public.wallet_fail_withdrawal(p_id uuid, p_error text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_tx public.wallet_transactions; v_save jsonb;
BEGIN
  SELECT * INTO v_tx FROM public.wallet_transactions WHERE id = p_id AND kind = 'withdrawal' FOR UPDATE;
  IF NOT FOUND OR v_tx.status <> 'pending' THEN RETURN; END IF;
  SELECT data INTO v_save FROM public.game_saves WHERE telegram_id = v_tx.telegram_id FOR UPDATE;
  v_save := COALESCE(v_save, '{}'::jsonb);
  v_save := jsonb_set(v_save, '{diamonds}', to_jsonb(COALESCE((v_save->>'diamonds')::bigint, 0) + v_tx.gems), true);
  v_save := jsonb_set(v_save, '{walletNet}', to_jsonb(COALESCE((v_save->>'walletNet')::bigint, 0) + v_tx.gems), true);
  UPDATE public.game_saves SET data = v_save, updated_at = now() WHERE telegram_id = v_tx.telegram_id;
  UPDATE public.wallet_transactions SET status = 'failed', error = left(p_error, 200), updated_at = now() WHERE id = p_id;
END $$;

-- Only one payout may be in flight per hot-wallet seqno; claims the send slot atomically.
CREATE OR REPLACE FUNCTION public.wallet_claim_send(p_id uuid, p_seqno integer, p_valid_until timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('wallet_hot_send'));
  IF EXISTS (SELECT 1 FROM public.wallet_transactions WHERE kind = 'withdrawal' AND status = 'pending' AND send_seqno IS NOT NULL AND id <> p_id) THEN RETURN false; END IF;
  UPDATE public.wallet_transactions SET send_seqno = p_seqno, send_valid_until = p_valid_until, updated_at = now()
  WHERE id = p_id AND status = 'pending' AND send_seqno IS NULL;
  RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION public.wallet_confirm_deposit(text, text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.wallet_request_withdrawal(bigint, text, bigint, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.wallet_fail_withdrawal(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.wallet_claim_send(uuid, integer, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_confirm_deposit(text, text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.wallet_request_withdrawal(bigint, text, bigint, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.wallet_fail_withdrawal(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.wallet_claim_send(uuid, integer, timestamptz) TO service_role;