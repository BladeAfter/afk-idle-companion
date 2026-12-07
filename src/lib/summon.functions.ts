import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import { actualSummonConfig, currentSummonHeroes } from "@/game/core/summonConfig";
import { simulateSummons } from "@/game/core/summonSimulation";
import { PROPOSED_SUMMON_CONFIG, summonConfigSchema, validateSummonPools } from "@/game/core/summonSystem";
import { verifyInitData } from "./telegram.server";
import { executeSummon, readStoredSummonConfig } from "./summon.server";

const init = z.string().min(1).max(4096);
const summonInput = z.object({ initData: init, requestId: z.string().uuid(), mode: z.enum(["basic", "heroic", "friendship"]), count: z.union([z.literal(1), z.literal(5), z.literal(10)]) });
export const summonRequest = createServerFn({ method: "POST" }).inputValidator(data => summonInput.parse(data)).handler(async ({ data }) => {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("unavailable");
  const user = await verifyInitData(data.initData, token);
  if (!user) throw new Error("session");
  const result = await executeSummon(user.id, data.requestId, data.mode, data.count);
  return { ok: result.ok, error: result.error, results: result.results, hearts: result.hearts, stateJson: JSON.stringify(result.state), heroes: result.results.map(item => item.heroId) };
});

export const readPublicSummonConfig = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const client = createClient<Database>(process.env["SUPABASE_URL"]!, key, { auth: { persistSession: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers); if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization"); headers.set("apikey", key); return fetch(input, { ...init, headers });
  } } });
  const { data, error } = await client.from("summon_config").select("config").eq("id", "default").maybeSingle();
  if (error) throw new Error("unavailable");
  const stored = data?.config ? summonConfigSchema.parse(data.config) : PROPOSED_SUMMON_CONFIG;
  return actualSummonConfig(stored);
});
async function requireAdmin(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"]; const user = token ? await verifyInitData(initData, token) : null;
  if (!user) throw new Error("session");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: allowed } = await supabaseAdmin.rpc("is_admin_telegram_user", { p_telegram_id: user.id });
  if (!allowed) throw new Error("mining.err_admin_forbidden");
  return supabaseAdmin;
}
export const getAdminSummonConfig = createServerFn({ method: "POST" }).inputValidator(data => z.object({ initData: init }).parse(data)).handler(async ({ data }) => {
  const db = await requireAdmin(data.initData);
  const [config, history] = await Promise.all([readStoredSummonConfig(), db.from("summon_history").select("mode,cost,currency,rarity,guarantee,created_at").order("created_at", { ascending: false }).limit(10000)]);
  if (history.error) throw new Error("unavailable");
  const rows = history.data ?? [];
  const modes = (["basic", "heroic", "friendship"] as const).map(mode => {
    const selected = rows.filter(row => row.mode === mode); const byRarity = Object.fromEntries((["n", "r", "sr", "ssr", "ur", "lr"] as const).map(rarity => [rarity, selected.filter(row => row.rarity === rarity).length]));
    return { mode, draws: selected.length, spent: selected.reduce((sum, row) => sum + Number(row.cost), 0), byRarity, guarantees: selected.filter(row => row.guarantee).length };
  });
  return { config, metrics: { modes, tracked: rows.length, minersGranted: rows.filter(row => ["sr", "ssr", "ur", "lr"].includes(row.rarity)).length } };
});
export const saveAdminSummonConfig = createServerFn({ method: "POST" }).inputValidator(data => z.object({ initData: init, config: summonConfigSchema }).parse(data)).handler(async ({ data }) => {
  const db = await requireAdmin(data.initData);
  if (data.config.active) {
    if (validateSummonPools(data.config, currentSummonHeroes()).length) throw new Error("summon.admin.pool_error");
    const simulation = simulateSummons(data.config, currentSummonHeroes(), 1_000_000);
    if (simulation.some(result => result.draws < 1_000_000 || result.errors.length)) throw new Error("summon.admin.simulation_required");
  }
  const { error } = await db.from("summon_config").upsert({ id: "default", config: data.config as unknown as NonNullable<Json>, updated_at: new Date().toISOString() });
  if (error) throw new Error("unavailable"); return data.config;
});
export const simulateAdminSummonConfig = createServerFn({ method: "POST" }).inputValidator(data => z.object({ initData: init, config: summonConfigSchema, draws: z.number().int().min(1000).max(1000000).default(1000000) }).parse(data)).handler(async ({ data }) => {
  await requireAdmin(data.initData); return simulateSummons(data.config, currentSummonHeroes(), data.draws);
});
