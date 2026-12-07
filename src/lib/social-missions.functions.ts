import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { displayName, verifyInitData } from "./telegram.server";
import { clientGameSnapshot, initialCloudSave } from "./economy-policy";
import { checkTelegramMembership } from "./social-membership.server";
import {
  normalizeIconKey,
  type SocialMissionAdminDto,
  type SocialMissionDto,
} from "./social-missions-policy";

const initSchema = z.string().min(1).max(4096);
const missionIdSchema = z.string().regex(/^[a-z0-9_]{3,64}$/);

interface RawMissionRow {
  id: string;
  title: string;
  description: string;
  channel_username: string;
  channel_url: string;
  reward_gold: number;
  icon_key: string;
  sort_order: number;
  active: boolean;
}

function mapMission(row: RawMissionRow, claimed: boolean): SocialMissionDto {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    channelUsername: row.channel_username,
    channelUrl: row.channel_url,
    rewardGold: row.reward_gold,
    iconKey: normalizeIconKey(row.icon_key),
    sortOrder: row.sort_order,
    active: row.active,
    claimed,
  };
}

async function ensureSave(telegramId: number, playerName: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", telegramId).maybeSingle();
  if (data?.data) return data.data as Record<string, unknown>;
  const fresh = initialCloudSave(Date.now(), playerName);
  await supabaseAdmin.from("game_saves").upsert(
    { telegram_id: telegramId, player_name: playerName, data: fresh as unknown as NonNullable<Json> },
    { onConflict: "telegram_id", ignoreDuplicates: true },
  );
  const { data: reloaded } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", telegramId).maybeSingle();
  return (reloaded?.data ?? fresh) as Record<string, unknown>;
}

async function requireAdmin(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram não configurado");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Sessão do Telegram inválida");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: allowed } = await supabaseAdmin.rpc("is_admin_telegram_user", { p_telegram_id: user.id });
  if (!allowed) throw new Error("mining.err_admin_forbidden");
  return { user, supabaseAdmin };
}

export const listSocialMissions = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: z.string().max(4096).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("social_missions")
      .select("id,title,description,channel_username,channel_url,reward_gold,icon_key,sort_order,active")
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(50);
    if (error) throw new Error("Não foi possível carregar as missões sociais");

    const claimedSet = new Set<string>();
    let ambassadorClaimedToday = false;
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (token && data.initData) {
      const user = await verifyInitData(data.initData, token);
      if (user) {
        const today = new Date().toISOString().slice(0, 10);
        const [{ data: claims }, { data: amb }] = await Promise.all([
          supabaseAdmin.from("social_mission_claims").select("mission_id").eq("telegram_id", user.id).limit(100),
          supabaseAdmin.from("ambassador_claims").select("day").eq("telegram_id", user.id).eq("day", today).limit(1),
        ]);
        for (const c of claims ?? []) claimedSet.add(c.mission_id);
        ambassadorClaimedToday = Boolean(amb?.length);
      }
    }

    return {
      missions: (rows ?? []).map((row) => mapMission(row, claimedSet.has(row.id))),
      ambassadorClaimedToday,
    };
  });

export const verifySocialMission = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: initSchema, missionId: missionIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) return { status: "unavailable" as const };
    const user = await verifyInitData(data.initData, token);
    if (!user) return { status: "unauthenticated" as const };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: mission, error } = await supabaseAdmin
      .from("social_missions")
      .select("id,channel_username,active")
      .eq("id", data.missionId)
      .maybeSingle();
    if (error) return { status: "unavailable" as const };
    if (!mission || !mission.active) return { status: "inactive" as const };

    const { data: existing, error: claimErr } = await supabaseAdmin
      .from("social_mission_claims")
      .select("mission_id")
      .eq("telegram_id", user.id)
      .eq("mission_id", mission.id)
      .limit(1);
    if (claimErr) return { status: "unavailable" as const };
    if (existing?.length) return { status: "claimed" as const };

    const membership = await checkTelegramMembership(token, mission.channel_username, user.id);
    if (membership.status === "unavailable") return { status: "unavailable" as const };
    if (membership.status === "not_member") return { status: "not_member" as const };
    return { status: "eligible" as const };
  });

export const claimSocialMission = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: initSchema, missionId: missionIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const empty = { credited: false, rewardGold: 0, stateJson: "" };
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) return { status: "unavailable" as const, ...empty };
    const user = await verifyInitData(data.initData, token);
    if (!user) return { status: "unauthenticated" as const, ...empty };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: mission, error } = await supabaseAdmin
      .from("social_missions")
      .select("id,channel_username,active")
      .eq("id", data.missionId)
      .maybeSingle();
    if (error) return { status: "unavailable" as const, ...empty };
    if (!mission || !mission.active) return { status: "inactive" as const, ...empty };

    const { data: existing, error: claimErr } = await supabaseAdmin
      .from("social_mission_claims")
      .select("mission_id")
      .eq("telegram_id", user.id)
      .eq("mission_id", mission.id)
      .limit(1);
    if (claimErr) return { status: "unavailable" as const, ...empty };
    if (existing?.length) {
      const save = await ensureSave(user.id, displayName(user).slice(0, 64));
      return { status: "claimed" as const, credited: false, rewardGold: 0, stateJson: JSON.stringify(clientGameSnapshot(save)) };
    }

    // Always re-verify real Telegram membership at claim time before crediting Gold.
    const membership = await checkTelegramMembership(token, mission.channel_username, user.id);
    if (membership.status === "unavailable") return { status: "unavailable" as const, ...empty };
    if (membership.status === "not_member") return { status: "not_member" as const, ...empty };

    await ensureSave(user.id, displayName(user).slice(0, 64));
    const { data: rpcResult, error: rpcErr } = await supabaseAdmin.rpc("claim_social_mission", {
      p_telegram_id: user.id,
      p_mission_id: mission.id,
      p_verified_status: membership.memberStatus,
    });
    if (rpcErr || !rpcResult || typeof rpcResult !== "object" || Array.isArray(rpcResult)) {
      return { status: "unavailable" as const, ...empty };
    }
    const record = rpcResult as Record<string, unknown>;
    const save = record["data"];
    if (!save || typeof save !== "object" || Array.isArray(save)) {
      return { status: "unavailable" as const, ...empty };
    }
    return {
      status: "claimed" as const,
      credited: record["credited"] === true,
      rewardGold: Number(record["reward_gold"] ?? 0),
      stateJson: JSON.stringify(clientGameSnapshot(save as Record<string, unknown>)),
    };
  });

export const adminListSocialMissions = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: initSchema }).parse(input))
  .handler(async ({ data }): Promise<SocialMissionAdminDto[]> => {
    const { supabaseAdmin } = await requireAdmin(data.initData);
    const { data: rows, error } = await supabaseAdmin
      .from("social_missions")
      .select("id,title,description,channel_username,channel_url,reward_gold,icon_key,sort_order,active")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) throw new Error("mining.err_generic");

    const missions = rows ?? [];
    const counts = await Promise.all(
      missions.map(async (m) => {
        const { count } = await supabaseAdmin
          .from("social_mission_claims")
          .select("mission_id", { count: "exact", head: true })
          .eq("mission_id", m.id);
        return [m.id, count ?? 0] as const;
      }),
    );
    const countMap = new Map<string, number>(counts);
    return missions.map((row) => ({ ...mapMission(row, false), claimCount: countMap.get(row.id) ?? 0 }));
  });

export const adminUpsertSocialMission = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      initData: initSchema,
      id: missionIdSchema,
      title: z.string().trim().min(1).max(120),
      description: z.string().trim().min(1).max(300),
      channelUsername: z.string().trim().min(2).max(120),
      channelUrl: z.string().trim().regex(/^https:\/\/t\.me\/[A-Za-z0-9_+/?=-]{3,200}$/),
      rewardGold: z.number().int().min(1).max(10_000_000),
      iconKey: z.enum(["banner", "chest", "scroll", "ambassador"]),
      sortOrder: z.number().int().min(0).max(9999),
      active: z.boolean(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await requireAdmin(data.initData);
    const { data: updated, error } = await supabaseAdmin.rpc("admin_upsert_social_mission", {
      p_actor_id: user.id,
      p_id: data.id,
      p_title: data.title,
      p_description: data.description,
      p_channel_username: data.channelUsername,
      p_channel_url: data.channelUrl,
      p_reward_gold: data.rewardGold,
      p_icon_key: data.iconKey,
      p_sort_order: data.sortOrder,
      p_active: data.active,
    });
    if (error || !updated) throw new Error(error?.message.includes("ADMIN_FORBIDDEN") ? "mining.err_admin_forbidden" : "mining.err_generic");
    return mapMission(updated as unknown as RawMissionRow, false);
  });

export const adminToggleSocialMission = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: initSchema, id: missionIdSchema, active: z.boolean() }).parse(input))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await requireAdmin(data.initData);
    const { data: updated, error } = await supabaseAdmin.rpc("admin_toggle_social_mission", {
      p_actor_id: user.id,
      p_id: data.id,
      p_active: data.active,
    });
    if (error || !updated) throw new Error(error?.message.includes("ADMIN_FORBIDDEN") ? "mining.err_admin_forbidden" : "mining.err_generic");
    return mapMission(updated as unknown as RawMissionRow, false);
  });