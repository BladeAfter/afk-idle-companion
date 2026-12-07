import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { heroById } from "@/game/heroes";
import { currentRarity } from "@/game/core/rarity";
import { ownedHeroes } from "@/game/core/heroOwnership";
import type {
  AdminDiamondConfig,
  AdminEconomyMetrics,
  AdminSuspiciousFlag,
  MiningStatus,
  TempleMiningTheme,
} from "@/game/core/diamondMining";
import { displayName, verifyInitData } from "./telegram.server";
import { clientGameSnapshot, initialCloudSave } from "./economy-policy";

const init = z.string().min(1).max(4096);
const requestId = z.string().regex(/^[a-zA-Z0-9-]{8,80}$/);
const heroIdSchema = z.string().regex(/^[a-z0-9-]{1,64}$/);

async function auth(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram não configurado");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Sessão do Telegram inválida");
  return user;
}

async function ensureSave(telegramId: number, playerName: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", telegramId).maybeSingle();
  if (data?.data) return data.data as Record<string, unknown>;
  const fresh = initialCloudSave(Date.now(), playerName);
  await supabaseAdmin.from("game_saves").upsert({
    telegram_id: telegramId,
    player_name: playerName,
    data: fresh as unknown as NonNullable<Json>,
  }, { onConflict: "telegram_id", ignoreDuplicates: true });
  const { data: reloaded } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", telegramId).maybeSingle();
  return (reloaded?.data ?? fresh) as Record<string, unknown>;
}

/** Computes each owned hero's current rarity from immutable base rarity + cloud ascensions. */
function buildRarityMap(save: Record<string, unknown>): Record<string, string> {
  const ascend = (save["ascend"] as Record<string, number> | undefined) ?? {};
  const out: Record<string, string> = {};
  for (const hero of ownedHeroes(save)) {
    out[hero.id] = currentRarity(hero.rarity, ascend[hero.id] ?? 0);
  }
  return out;
}

function mapMiningError(message: string): string {
  if (message.includes("MINING_DISABLED")) return "mining.err_disabled";
  if (message.includes("MINING_ACCOUNT_TOO_NEW")) return "mining.err_account_age";
  if (message.includes("MINING_STAGE_LOCKED")) return "mining.err_stage_locked";
  if (message.includes("MINING_HERO_LEVEL_LOW")) return "mining.err_hero_level";
  if (message.includes("MINING_RARITY_INELIGIBLE")) return "mining.err_rarity";
  if (message.includes("MINING_DUPLICATE_HERO")) return "mining.err_duplicate";
  if (message.includes("MINING_NOTHING_TO_COLLECT")) return "mining.err_nothing";
  if (message.includes("VIP_LEVEL_REQUIRED")) return "vip.err_level_required";
  if (message.includes("ADMIN_FORBIDDEN")) return "mining.err_admin_forbidden";
  return "mining.err_generic";
}

export const getMiningStatus = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const save = await ensureSave(user.id, displayName(user).slice(0, 64));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: status, error } = await supabaseAdmin.rpc("mining_get_status", {
      p_telegram_id: user.id,
      p_rarity_updates: buildRarityMap(save) as unknown as Json,
    });
    if (error || !status) throw new Error(mapMiningError(error?.message ?? ""));
    return status as unknown as MiningStatus;
  });

export const setMiningSlot = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, slot: z.number().int().min(1).max(5), heroId: heroIdSchema.nullable() }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const save = await ensureSave(user.id, displayName(user).slice(0, 64));
    const rarityMap = buildRarityMap(save);
    let effectiveRarity = "";
    let permanentLevel = 0;
    if (data.heroId) {
      const hero = heroById(data.heroId);
      const owned = ownedHeroes(save).some((h) => h.id === data.heroId);
      if (!hero || !owned) throw new Error("mining.err_hero_missing");
      const levels = (save["heroLevels"] as Record<string, number> | undefined) ?? {};
      permanentLevel = Math.max(1, Math.floor(Number(levels[data.heroId] ?? 1)));
      effectiveRarity = rarityMap[data.heroId] ?? hero.rarity;
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: status, error } = await supabaseAdmin.rpc("mining_set_slot", {
      p_telegram_id: user.id,
      p_slot: data.slot,
      p_hero_id: data.heroId ?? "",
      p_effective_rarity: effectiveRarity,
      p_hero_level: permanentLevel,
      p_rarity_updates: rarityMap as unknown as Json,
    });
    if (error || !status) throw new Error(mapMiningError(error?.message ?? ""));
    return status as unknown as MiningStatus;
  });

export const collectMiningDiamonds = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, requestId }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const save = await ensureSave(user.id, displayName(user).slice(0, 64));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: res, error } = await supabaseAdmin.rpc("mining_collect", {
      p_telegram_id: user.id,
      p_request_id: data.requestId,
      p_rarity_updates: buildRarityMap(save) as unknown as Json,
    });
    if (error || !res) throw new Error(mapMiningError(error?.message ?? ""));
    const payload = res as unknown as { collected: number; microRemaining: number; save: Record<string, unknown>; status: MiningStatus };
    return {
      collected: payload.collected,
      microRemaining: payload.microRemaining,
      status: payload.status,
      save: JSON.stringify(clientGameSnapshot({ ...(payload.save ?? {}) })),
    };
  });

export const setMiningTempleTheme = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, theme: z.enum(["default", "astral", "imperial"]) }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: status, error } = await supabaseAdmin.rpc("mining_set_temple_theme", {
      p_telegram_id: user.id,
      p_theme: data.theme as TempleMiningTheme,
    });
    if (error || !status) throw new Error(mapMiningError(error?.message ?? ""));
    return status as unknown as MiningStatus;
  });

export const getAdminEconomyDashboard = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: allowed } = await supabaseAdmin.rpc("is_admin_telegram_user", { p_telegram_id: user.id });
    if (!allowed) throw new Error("mining.err_admin_forbidden");
    const [{ data: metrics, error }, { data: flags }] = await Promise.all([
      supabaseAdmin.rpc("get_diamond_economy_metrics"),
      supabaseAdmin.from("economy_suspicious_flags").select("id,telegram_id,reason,severity,status,created_at").order("created_at", { ascending: false }).limit(30),
    ]);
    if (error || !metrics) throw new Error("mining.err_generic");
    return {
      metrics: metrics as unknown as AdminEconomyMetrics,
      flags: (flags ?? []) as AdminSuspiciousFlag[],
    };
  });

export const updateAdminDiamondConfig = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    initData: init,
    patch: z.object({
      mining_enabled: z.boolean().optional(),
      campaign_milestones_enabled: z.boolean().optional(),
      daily_account_cap: z.number().int().min(0).max(100000).optional(),
      storage_cap_hours: z.number().int().min(1).max(168).optional(),
      min_account_age_days: z.number().int().min(0).max(365).optional(),
      min_campaign_stage: z.number().int().min(0).max(1000).optional(),
      min_hero_level: z.number().int().min(1).max(200).optional(),
      slot_unlock_stages: z.array(z.number().int().min(1).max(1000)).min(1).max(5).optional(),
      campaign_reward_5: z.number().int().min(0).max(1000).optional(),
      campaign_reward_10: z.number().int().min(0).max(1000).optional(),
      campaign_reward_50: z.number().int().min(0).max(1000).optional(),
      free_diamonds_withdrawable: z.boolean().optional(),
      rates_per_day: z.object({
        n: z.number().int().min(0),
        r: z.number().int().min(0),
        sr: z.number().int().min(0),
        ssr: z.number().int().min(0),
        ur: z.number().int().min(0),
        lr: z.number().int().min(0),
      }).optional(),
    }),
  }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin.rpc("admin_update_diamond_config", {
      p_actor_id: user.id,
      p_patch: data.patch as unknown as Json,
    });
    if (error || !updated) throw new Error(mapMiningError(error?.message ?? ""));
    return updated as unknown as AdminDiamondConfig;
  });

export const reviewAdminSuspiciousFlag = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, flagId: z.string().uuid(), status: z.enum(["cleared", "confirmed", "pending_review"]) }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.rpc("admin_review_suspicious_flag", {
      p_actor_id: user.id,
      p_flag_id: data.flagId,
      p_status: data.status,
    });
    if (error || !row) throw new Error(mapMiningError(error?.message ?? ""));
    return { id: (row as unknown as AdminSuspiciousFlag).id, status: (row as unknown as AdminSuspiciousFlag).status };
  });