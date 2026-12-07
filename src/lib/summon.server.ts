import type { Json } from "@/integrations/supabase/types";
import { actualSummonConfig, currentSummonHeroes } from "@/game/core/summonConfig";
import { prepareSummon, type SummonResultItem } from "@/game/core/summonEngine";
import { PROPOSED_SUMMON_CONFIG, summonConfigSchema, validateSummonPools, type SummonModeId } from "@/game/core/summonSystem";
import { clientGameSnapshot } from "./economy-policy";

export interface SummonServerResult { ok: boolean; error: string; results: SummonResultItem[]; state: Record<string, unknown>; hearts: number }
const secureRandom = () => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;
export async function readStoredSummonConfig() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("summon_config").select("config").eq("id", "default").maybeSingle();
  if (error) throw new Error("unavailable");
  return data?.config ? summonConfigSchema.parse(data.config) : PROPOSED_SUMMON_CONFIG;
}
export async function executeSummon(userId: number, requestId: string, mode: SummonModeId, count: 1 | 5 | 10): Promise<SummonServerResult> {
  const empty = { ok: false, error: "unavailable", results: [], state: {}, hearts: 0 } satisfies SummonServerResult;
  try {
    const stored = await readStoredSummonConfig();
    const config = actualSummonConfig(stored);
    if (stored.active && validateSummonPools(stored, currentSummonHeroes()).length) return { ...empty, error: "pool" };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    for (let attempt = 0; attempt < 6; attempt++) {
      const { data: row, error } = await db.from("game_saves").select("data,updated_at").eq("telegram_id", userId).maybeSingle();
      if (error || !row) return empty;
      const current = (row.data ?? {}) as Record<string, unknown>;
      let prepared: ReturnType<typeof prepareSummon>;
      try { prepared = prepareSummon(current, mode, count, config, secureRandom); }
      catch (error) { return { ...empty, error: error instanceof Error ? error.message : "invalid", state: clientGameSnapshot(current) }; }
      const { data: value, error: commitError } = await db.rpc("summon_commit", {
        p_user: userId, p_request: requestId, p_mode: mode, p_count: count, p_cost: prepared.price.cost, p_currency: prepared.price.currency,
        p_results: prepared.results as unknown as Json, p_next_state: prepared.next as unknown as Json, p_pity: prepared.pity as unknown as Json, p_expected_updated_at: row.updated_at,
      });
      if (commitError) {
        if (commitError.message.includes("SUMMON_CONFLICT")) continue;
        const message = commitError.message.includes("Not enough") || commitError.message.includes("Insufficient") ? "balance" : "unavailable";
        return { ...empty, error: message, state: clientGameSnapshot(current) };
      }
      if (!value || typeof value !== "object" || Array.isArray(value)) return empty;
      const result = value as Record<string, unknown>;
      const state = result["state"] && typeof result["state"] === "object" && !Array.isArray(result["state"]) ? result["state"] as Record<string, unknown> : prepared.next;
      const raw = Array.isArray(result["results"]) ? result["results"] : prepared.results;
      const results = raw.filter((item): item is SummonResultItem => !!item && typeof item === "object" && typeof (item as Record<string, unknown>)["heroId"] === "string");
      return { ok: true, error: "", results, state: clientGameSnapshot(state), hearts: Number(result["hearts"] ?? 0) };
    }
    return empty;
  } catch { return empty; }
}
