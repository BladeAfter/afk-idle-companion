CREATE TABLE public.referral_codes (
  telegram_id bigint PRIMARY KEY,
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]{6}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.referral_codes TO service_role;
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.referrals (
  invitee_id bigint PRIMARY KEY,
  inviter_id bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (invitee_id <> inviter_id)
);
CREATE INDEX referrals_inviter_idx ON public.referrals(inviter_id);
GRANT ALL ON public.referrals TO service_role;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_referral(p_invitee bigint, p_code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_inviter bigint; v_cur bigint; i int := 0;
BEGIN
  IF p_code !~ '^[A-Z0-9]{6}$' THEN RETURN 'INVALID_CODE'; END IF;
  SELECT telegram_id INTO v_inviter FROM referral_codes WHERE code = p_code;
  IF v_inviter IS NULL THEN RETURN 'INVALID_CODE'; END IF;
  IF v_inviter = p_invitee THEN RETURN 'SELF'; END IF;
  PERFORM pg_advisory_xact_lock(p_invitee);
  IF EXISTS (SELECT 1 FROM referrals WHERE invitee_id = p_invitee) THEN RETURN 'ALREADY_LINKED'; END IF;
  v_cur := v_inviter;
  WHILE v_cur IS NOT NULL AND i < 50 LOOP
    IF v_cur = p_invitee THEN RETURN 'CYCLE'; END IF;
    SELECT inviter_id INTO v_cur FROM referrals WHERE invitee_id = v_cur;
    i := i + 1;
  END LOOP;
  INSERT INTO referrals(invitee_id, inviter_id) VALUES (p_invitee, v_inviter);
  RETURN 'OK';
END $$;
REVOKE ALL ON FUNCTION public.claim_referral(bigint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_referral(bigint, text) TO service_role;