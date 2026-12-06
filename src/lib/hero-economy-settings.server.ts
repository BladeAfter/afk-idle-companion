import { heroEconomySettingsSchema } from "@/game/core/heroEconomySettings";
/** Server-only configuration; no public/admin write endpoint is exposed. */
export async function readHeroEconomySettings() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("hero_economy_config").select("levels,potions,rewards").eq("id", "default").single();
  if (error || !data) throw new Error("Save failed");
  return heroEconomySettingsSchema.parse(data);
}