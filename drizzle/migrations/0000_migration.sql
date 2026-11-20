CREATE TABLE public.game_saves (
  telegram_id bigint PRIMARY KEY,
  player_name text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.game_saves TO service_role;
ALTER TABLE public.game_saves ENABLE ROW LEVEL SECURITY;
-- No client policies: saves are read/written only by server functions after verifying Telegram login data.