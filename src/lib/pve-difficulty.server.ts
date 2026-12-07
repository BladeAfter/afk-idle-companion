import { DEFAULT_PVE_DIFFICULTY, type PveDifficultyConfig } from "@/game/core/difficulty";
import { pveDifficultySchema } from "@/game/core/difficultySchema";

/** Authoritative configuration used by real server-side combat. */
export async function readPveDifficulty(): Promise<PveDifficultyConfig> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("pve_difficulty_config").select("config").eq("id", "default").maybeSingle();
  if (error) throw new Error("Could not read PvE difficulty");
  return data?.config ? pveDifficultySchema.parse(data.config) : DEFAULT_PVE_DIFFICULTY;
}
