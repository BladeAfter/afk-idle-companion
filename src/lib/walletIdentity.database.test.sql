BEGIN;
INSERT INTO public.game_saves(telegram_id,player_name,data) VALUES
 (9900000000081,'QA Wallet A','{"diamonds":20000,"walletNet":20000}'::jsonb),
 (9900000000082,'QA Wallet B','{"diamonds":20000,"walletNet":20000}'::jsonb);
INSERT INTO public.wallet_proof_challenges(payload,telegram_id,domain,expires_at) VALUES
 (repeat('1',64),9900000000081,'localhost',now()+interval '10 minutes'),
 (repeat('2',64),9900000000082,'localhost',now()+interval '10 minutes'),
 (repeat('3',64),9900000000082,'localhost',now()+interval '10 minutes'),
 (repeat('4',64),9900000000081,'localhost',now()+interval '10 minutes'),
 (repeat('5',64),9900000000081,'localhost',now()+interval '10 minutes'),
 (repeat('6',64),9900000000082,'localhost',now()+interval '10 minutes'),
 (repeat('7',64),9900000000081,'localhost',now()+interval '10 minutes');

DO $$
DECLARE v_status jsonb; v_tx uuid; v_destination text;
BEGIN
  v_status:=public.wallet_link_wallet(9900000000081,'0:'||repeat('a',64),'UQ'||repeat('A',46),repeat('1',64),'qa-link-a-0001');
  IF v_status->>'status'<>'verified' OR v_status->>'sessionMatches'<>'true' OR v_status ? 'raw' OR v_status ? 'display' THEN RAISE EXCEPTION 'Wallet A link/status mismatch'; END IF;
  PERFORM public.wallet_link_wallet(9900000000082,'0:'||repeat('b',64),'UQ'||repeat('B',46),repeat('2',64),'qa-link-b-0001');
  BEGIN
    PERFORM public.wallet_link_wallet(9900000000082,'0:'||repeat('a',64),'UQ'||repeat('A',46),repeat('3',64),'qa-link-b-0002');
    RAISE EXCEPTION 'Duplicate wallet was accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'WALLET_ALREADY_LINKED' THEN RAISE; END IF; END;
  v_status:=public.wallet_session_status(9900000000081,'0:'||repeat('a',64));
  IF v_status->>'sessionMatches'<>'true' THEN RAISE EXCEPTION 'Wallet A did not return on A'; END IF;
  v_status:=public.wallet_session_status(9900000000082,'0:'||repeat('a',64));
  IF v_status->>'sessionMatches'<>'false' THEN RAISE EXCEPTION 'Wallet A leaked into B'; END IF;
  v_status:=public.wallet_session_status(9900000000082,'0:'||repeat('b',64));
  IF v_status->>'sessionMatches'<>'true' THEN RAISE EXCEPTION 'Wallet B did not bind to B'; END IF;

  UPDATE public.player_wallets SET withdrawal_locked_until=now()-interval '1 second' WHERE telegram_id=9900000000081;
  PERFORM public.wallet_request_withdrawal(9900000000081,'qa-withdraw-a-01',5000,'UQ'||repeat('A',46),'IM-WD-QA-A-0001',repeat('4',64));
  SELECT id,destination INTO v_tx,v_destination FROM public.wallet_transactions WHERE telegram_id=9900000000081 AND request_id='qa-withdraw-a-01';
  IF v_destination<>'UQ'||repeat('A',46) THEN RAISE EXCEPTION 'Original destination not locked'; END IF;
  IF (SELECT data->>'diamonds' FROM public.game_saves WHERE telegram_id=9900000000081)<>'15000' THEN RAISE EXCEPTION 'Withdrawal reservation mismatch'; END IF;

  BEGIN
    PERFORM public.wallet_request_withdrawal(9900000000082,'qa-withdraw-b-01',5000,'UQ'||repeat('A',46),'IM-WD-QA-B-0001',repeat('6',64));
    RAISE EXCEPTION 'Cross-account withdrawal was accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'WALLET_SESSION_MISMATCH' THEN RAISE; END IF; END;

  PERFORM public.wallet_link_wallet(9900000000081,'0:'||repeat('c',64),'UQ'||repeat('C',46),repeat('5',64),'qa-change-a-0001');
  IF (SELECT destination FROM public.wallet_transactions WHERE id=v_tx)<>v_destination THEN RAISE EXCEPTION 'Wallet change modified pending destination'; END IF;
  IF (SELECT withdrawal_locked_until FROM public.player_wallets WHERE telegram_id=9900000000081)<now()+interval '23 hours' THEN RAISE EXCEPTION '24-hour lock missing'; END IF;
  BEGIN
    PERFORM public.wallet_request_withdrawal(9900000000081,'qa-withdraw-a-02',5000,'UQ'||repeat('C',46),'IM-WD-QA-A-0002',repeat('7',64));
    RAISE EXCEPTION 'Locked withdrawal was accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'WALLET_WITHDRAWAL_LOCKED' THEN RAISE; END IF; END;
  PERFORM public.wallet_link_wallet(9900000000081,'0:'||repeat('c',64),'UQ'||repeat('C',46),repeat('5',64),'qa-change-a-0001');
END $$;
ROLLBACK;
