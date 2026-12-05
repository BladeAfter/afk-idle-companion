import type { CombatTuning } from "@/game/core/classCatalog";
import { verifyInitData } from "./telegram.server";

function adminIds() {
  return (process.env["COMBAT_ADMIN_IDS"] ?? "").split(",").flatMap((id) => {
    const value = Number(id.trim());
    return Number.isSafeInteger(value) && value > 0 ? [value] : [];
  });
}

export function combatConfigOwner() {
  return adminIds()[0];
}

export async function combatAdmin(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token || !initData) return false;
  const user = await verifyInitData(initData, token);
  return !!user && adminIds().includes(user.id);
}

/** The first allowed administrator's existing save holds the shared server-side balance policy. */
export async function readCombatTuning(): Promise<CombatTuning> {
  const owner = combatConfigOwner();
  if (!owner) return {};
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("game_saves").select("tuning:data->combatTuning").eq("telegram_id", owner).maybeSingle();
  if (error) throw new Error("Could not read combat settings");
  return (data?.tuning as CombatTuning | undefined | null) ?? {};
}
