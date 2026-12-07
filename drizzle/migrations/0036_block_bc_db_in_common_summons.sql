CREATE OR REPLACE FUNCTION public.summon_history_block_excluded()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public','pg_temp' AS $$
BEGIN
  IF NEW.mode IN ('basic','heroic','friendship') AND NEW.hero_id ~ '^(bc|db)-' THEN
    RAISE EXCEPTION 'INVALID_HERO';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.summon_history_block_excluded() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS summon_history_block_excluded ON public.summon_history;
CREATE TRIGGER summon_history_block_excluded BEFORE INSERT ON public.summon_history
FOR EACH ROW EXECUTE FUNCTION public.summon_history_block_excluded();