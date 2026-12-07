import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import { DEFAULT_PVE_DIFFICULTY, type PveMode } from "@/game/core/difficulty";
import { pveDifficultySchema } from "@/game/core/difficultySchema";
import { simulatePveProgression } from "@/game/core/difficultySimulation";
import { verifyInitData } from "./telegram.server";

const init = z.string().min(1).max(4096);

async function requireAdmin(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const user = token ? await verifyInitData(initData, token) : null;
  if (!user) throw new Error("Sessão do Telegram inválida");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: allowed } = await supabaseAdmin.rpc("is_admin_telegram_user", { p_telegram_id: user.id });
  if (!allowed) throw new Error("mining.err_admin_forbidden");
  return { user, supabaseAdmin };
}

export const readPublicPveDifficulty = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const client = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await client.from("pve_difficulty_config").select("config").eq("id", "default").maybeSingle();
  if (error) throw new Error("Could not read PvE difficulty");
  return data?.config ? pveDifficultySchema.parse(data.config) : DEFAULT_PVE_DIFFICULTY;
});

export const savePveDifficulty = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ initData: init, config: pveDifficultySchema }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await requireAdmin(data.initData);
    const { error } = await supabaseAdmin.from("pve_difficulty_config").upsert({ id: "default", config: data.config as unknown as NonNullable<Json>, updated_at: new Date().toISOString() });
    if (error) throw new Error("Could not save PvE difficulty");
    return data.config;
  });

type HistoryRow = { mode: PveMode | "skirmish"; stage: number; won: boolean; rewards: unknown; created_at: string };
export const getAdminPveDifficulty = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ initData: init }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await requireAdmin(data.initData);
    const [{ data: configRow, error }, { data: history, error: historyError }] = await Promise.all([
      supabaseAdmin.from("pve_difficulty_config").select("config").eq("id", "default").maybeSingle(),
      supabaseAdmin.from("pve_battle_history").select("mode,stage,won,rewards,created_at").order("created_at", { ascending: false }).limit(5000),
    ]);
    if (error || historyError) throw new Error("Could not read PvE metrics");
    const rows = (history ?? []) as HistoryRow[];
    const wins = rows.filter(row => row.won).length;
    const groups = new Map<string, { mode: string; stage: number; attempts: number; wins: number; losses: number }>();
    const daily = new Map<string, { day: string; gold: number; exp: number; diamonds: number }>();
    for (const row of rows) {
      const key = `${row.mode}:${row.stage}`;
      const group = groups.get(key) ?? { mode: row.mode, stage: row.stage, attempts: 0, wins: 0, losses: 0 };
      group.attempts += 1;
      group.wins += row.won ? 1 : 0;
      group.losses += row.won ? 0 : 1;
      groups.set(key, group);
      const day = row.created_at.slice(0, 10);
      const bucket = daily.get(day) ?? { day, gold: 0, exp: 0, diamonds: 0 };
      const rewards = (row.rewards ?? {}) as Record<string, unknown>;
      bucket.gold += Number(rewards["gold"] ?? 0) || 0;
      bucket.exp += Number(rewards["exp"] ?? 0) || 0;
      bucket.diamonds += Number(rewards["diamonds"] ?? 0) || 0;
      daily.set(day, bucket);
    }
    return {
      config: configRow?.config ? pveDifficultySchema.parse(configRow.config) : DEFAULT_PVE_DIFFICULTY,
      metrics: {
        attempts: rows.length,
        wins,
        winRate: rows.length ? wins / rows.length : 0,
        stuck: [...groups.values()].sort((a, b) => b.losses - a.losses || a.stage - b.stage).slice(0, 8).map(group => ({ ...group, winRate: group.attempts ? group.wins / group.attempts : 0 })),
        daily: [...daily.values()].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 7),
      },
    };
  });

export const simulatePveDifficulty = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({
    initData: init,
    config: pveDifficultySchema,
    indexes: z.array(z.number().int().min(1).max(10_000)).min(1).max(12),
  }).parse(input))
  .handler(async ({ data }) => {
    await requireAdmin(data.initData);
    return simulatePveProgression(data.config, data.indexes);
  });
