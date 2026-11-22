ALTER TABLE public.guilds
  ADD COLUMN IF NOT EXISTS emblem text NOT NULL DEFAULT 'lion',
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'pt',
  ADD COLUMN IF NOT EXISTS entry text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS min_level integer NOT NULL DEFAULT 1;

CREATE TABLE public.guild_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id uuid NOT NULL REFERENCES public.guilds(id) ON DELETE CASCADE,
  telegram_id bigint NOT NULL,
  player_name text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (guild_id, telegram_id)
);

CREATE INDEX IF NOT EXISTS guild_requests_telegram_idx ON public.guild_requests (telegram_id);

GRANT ALL ON public.guild_requests TO service_role;

ALTER TABLE public.guild_requests ENABLE ROW LEVEL SECURITY;