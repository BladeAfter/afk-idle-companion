CREATE TABLE public.pve_difficulty_config (
  id text PRIMARY KEY DEFAULT 'default',
  config jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pve_difficulty_config TO anon, authenticated;
GRANT ALL ON public.pve_difficulty_config TO service_role;
ALTER TABLE public.pve_difficulty_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read public PvE difficulty" ON public.pve_difficulty_config
  FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.pve_difficulty_config (id, config) VALUES (
  'default',
  '{"version":1,"active":false,"campaign":{"initialPower":1000,"bands":[{"from":1,"to":100,"growth":1.03},{"from":101,"to":300,"growth":1.018},{"from":301,"to":600,"growth":1.01},{"from":601,"to":1000,"growth":1.006},{"from":1001,"to":null,"growth":1.003}],"bossEvery":10,"superEvery":50,"supremeEvery":100},"tower":{"initialPower":1500,"bands":[{"from":1,"to":100,"growth":1.04},{"from":101,"to":300,"growth":1.022},{"from":301,"to":600,"growth":1.012},{"from":601,"to":1000,"growth":1.007},{"from":1001,"to":null,"growth":1.004}],"bossEvery":5,"superEvery":25,"supremeEvery":100},"bossMultipliers":{"boss":1.35,"grand":1.65,"mythic":2}}'::jsonb
);

CREATE TABLE public.pve_battle_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  telegram_id bigint NOT NULL REFERENCES public.game_saves(telegram_id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  mode text NOT NULL CHECK (mode IN ('campaign', 'tower', 'skirmish')),
  stage integer NOT NULL CHECK (stage > 0),
  won boolean NOT NULL,
  player_power bigint NOT NULL CHECK (player_power >= 0),
  enemy_power bigint NOT NULL CHECK (enemy_power >= 0),
  rewards jsonb NOT NULL DEFAULT '{}'::jsonb,
  difficulty jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (telegram_id, request_id)
);
GRANT ALL ON public.pve_battle_history TO service_role;
ALTER TABLE public.pve_battle_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX pve_battle_history_player_time_idx ON public.pve_battle_history (telegram_id, created_at DESC);
CREATE INDEX pve_battle_history_stage_result_idx ON public.pve_battle_history (mode, stage, won, created_at DESC);
CREATE INDEX pve_battle_history_created_idx ON public.pve_battle_history (created_at DESC);