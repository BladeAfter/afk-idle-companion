CREATE TABLE public.guilds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  points integer NOT NULL DEFAULT 1000,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  created_by bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.guild_members (
  telegram_id bigint PRIMARY KEY,
  guild_id uuid NOT NULL REFERENCES public.guilds(id) ON DELETE CASCADE,
  player_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'member',
  contribution integer NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX guild_members_guild_idx ON public.guild_members(guild_id);
CREATE TABLE public.guild_boss_hits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id uuid NOT NULL REFERENCES public.guilds(id) ON DELETE CASCADE,
  telegram_id bigint NOT NULL,
  day date NOT NULL DEFAULT current_date,
  damage bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX guild_boss_hits_day_idx ON public.guild_boss_hits(guild_id, day);
CREATE TABLE public.guild_wars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id uuid NOT NULL REFERENCES public.guilds(id) ON DELETE CASCADE,
  opponent_id uuid NOT NULL REFERENCES public.guilds(id) ON DELETE CASCADE,
  telegram_id bigint NOT NULL,
  win boolean NOT NULL,
  day date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX guild_wars_member_day_idx ON public.guild_wars(telegram_id, day);
GRANT ALL ON public.guilds, public.guild_members, public.guild_boss_hits, public.guild_wars TO service_role;
ALTER TABLE public.guilds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_boss_hits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_wars ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.record_guild_war(p_telegram_id bigint, p_opponent uuid, p_win boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g uuid; n int;
BEGIN
  SELECT guild_id INTO g FROM guild_members WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF g IS NULL THEN RAISE EXCEPTION 'no guild'; END IF;
  IF g = p_opponent THEN RAISE EXCEPTION 'same guild'; END IF;
  SELECT count(*) INTO n FROM guild_wars WHERE telegram_id = p_telegram_id AND day = current_date;
  IF n >= 5 THEN RAISE EXCEPTION 'daily limit'; END IF;
  INSERT INTO guild_wars(guild_id, opponent_id, telegram_id, win) VALUES (g, p_opponent, p_telegram_id, p_win);
  UPDATE guilds SET points = GREATEST(0, points + CASE WHEN p_win THEN 30 ELSE -10 END),
    wins = wins + CASE WHEN p_win THEN 1 ELSE 0 END, losses = losses + CASE WHEN p_win THEN 0 ELSE 1 END WHERE id = g;
  IF p_win THEN UPDATE guilds SET points = GREATEST(0, points - 10), losses = losses + 1 WHERE id = p_opponent;
  ELSE UPDATE guilds SET wins = wins + 1, points = points + 10 WHERE id = p_opponent; END IF;
  UPDATE guild_members SET contribution = contribution + CASE WHEN p_win THEN 30 ELSE 5 END WHERE telegram_id = p_telegram_id;
  RETURN jsonb_build_object('remaining', 4 - n);
END $$;

CREATE OR REPLACE FUNCTION public.record_guild_boss_hit(p_telegram_id bigint, p_damage bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g uuid; n int; total bigint;
BEGIN
  SELECT guild_id INTO g FROM guild_members WHERE telegram_id = p_telegram_id FOR UPDATE;
  IF g IS NULL THEN RAISE EXCEPTION 'no guild'; END IF;
  SELECT count(*) INTO n FROM guild_boss_hits WHERE telegram_id = p_telegram_id AND day = current_date;
  IF n >= 3 THEN RAISE EXCEPTION 'daily limit'; END IF;
  INSERT INTO guild_boss_hits(guild_id, telegram_id, damage) VALUES (g, p_telegram_id, LEAST(GREATEST(p_damage, 0), 50000000));
  UPDATE guild_members SET contribution = contribution + 20 WHERE telegram_id = p_telegram_id;
  SELECT coalesce(sum(damage),0) INTO total FROM guild_boss_hits WHERE guild_id = g AND day = current_date;
  RETURN jsonb_build_object('remaining', 2 - n, 'total', total);
END $$;
REVOKE ALL ON FUNCTION public.record_guild_war(bigint, uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_guild_boss_hit(bigint, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_guild_war(bigint, uuid, boolean), public.record_guild_boss_hit(bigint, bigint) TO service_role;