import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { effectiveVipLevel, VIP_MAX_LEVEL } from "@/game/core/vip";
import { verifyInitData } from "./telegram.server";
import { combatAdmin } from "./combat-tuning.server";

const initSchema = z.string().min(1).max(4096);

export interface VipAdminOverview {
  totalPlayers: number;
  totalDiamondsConsumed: number;
  distribution: { level: number; count: number }[];
  recentLedger: {
    id: string;
    telegramId: number;
    source: string;
    diamondsSpent: number;
    vipExpDelta: number;
    vipLevelAfter: number;
    createdAt: string;
  }[];
  auditLogs: {
    id: string;
    actorTelegramId: number;
    action: string;
    note: string;
    createdAt: string;
  }[];
  eligibleSources: string[];
}

async function requireVipAdmin(initData: string) {
  const allowed = await combatAdmin(initData);
  if (!allowed) throw new Error("Not allowed");
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const user = token ? await verifyInitData(initData, token) : null;
  if (!user) throw new Error("Not allowed");
  return user;
}

export const canManageVip = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: initSchema }).parse(input))
  .handler(async ({ data }) => ({ allowed: await combatAdmin(data.initData) }));

export const getVipAdminOverview = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: initSchema }).parse(input))
  .handler(async ({ data }): Promise<VipAdminOverview> => {
    await requireVipAdmin(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [savesRes, ledgerRes, logsRes, cfgRes] = await Promise.all([
      supabaseAdmin.from("game_saves").select("telegram_id, data").limit(1000),
      supabaseAdmin
        .from("vip_exp_ledger")
        .select("id, telegram_id, source, diamonds_spent, vip_exp_delta, vip_level_after, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin
        .from("vip_audit_logs")
        .select("id, actor_telegram_id, action, note, created_at")
        .order("created_at", { ascending: false })
        .limit(30),
      supabaseAdmin.from("vip_config").select("eligible_sources").eq("id", "default").maybeSingle(),
    ]);
    if (savesRes.error || ledgerRes.error || logsRes.error || cfgRes.error) {
      throw new Error("Load failed");
    }
    const dist = Array.from({ length: VIP_MAX_LEVEL + 1 }, (_, level) => ({ level, count: 0 }));
    for (const row of savesRes.data ?? []) {
      const save = (row.data ?? {}) as Record<string, unknown>;
      const lvl = effectiveVipLevel(Number(save["vip"] ?? 0), Number(save["vipExp"] ?? 0));
      if (dist[lvl]) dist[lvl]!.count += 1;
    }
    const totalDiamondsConsumed = (ledgerRes.data ?? []).reduce(
      (sum, row) => sum + Math.max(0, Number(row.diamonds_spent ?? 0)),
      0,
    );
    return {
      totalPlayers: (savesRes.data ?? []).length,
      totalDiamondsConsumed,
      distribution: dist,
      recentLedger: (ledgerRes.data ?? []).map((row) => ({
        id: row.id,
        telegramId: row.telegram_id,
        source: row.source,
        diamondsSpent: Number(row.diamonds_spent),
        vipExpDelta: Number(row.vip_exp_delta),
        vipLevelAfter: row.vip_level_after,
        createdAt: row.created_at,
      })),
      auditLogs: (logsRes.data ?? []).map((row) => ({
        id: row.id,
        actorTelegramId: row.actor_telegram_id,
        action: row.action,
        note: row.note,
        createdAt: row.created_at,
      })),
      eligibleSources: cfgRes.data?.eligible_sources ?? [],
    };
  });

/** Reverses VIP EXP on verified fraud/refund cases with full immutable audit trail. */
export const reverseVipExpAdmin = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      initData: initSchema,
      targetTelegramId: z.number().int().positive(),
      expDelta: z.number().int().max(-1),
      reason: z.string().min(4).max(200),
      requestId: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const admin = await requireVipAdmin(data.initData);
    const { updateGameSaveJson } = await import("./game-save-json.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { vipLevelForExp } = await import("@/game/core/vip");
    let beforeExp = 0;
    let afterExp = 0;
    let afterVip = 0;
    await updateGameSaveJson(data.targetTelegramId, (current) => {
      beforeExp = Math.max(0, Number(current["vipExp"] ?? 0));
      afterExp = Math.max(0, beforeExp + data.expDelta);
      afterVip = vipLevelForExp(afterExp);
      return { ...current, vipExp: afterExp, vip: afterVip };
    });
    await supabaseAdmin.from("vip_exp_ledger").upsert(
      {
        telegram_id: data.targetTelegramId,
        source: "admin_reversal",
        request_id: data.requestId,
        diamonds_spent: 0,
        vip_exp_delta: afterExp - beforeExp,
        vip_exp_after: afterExp,
        vip_level_after: afterVip,
        meta: { actor: admin.id, reason: data.reason },
      },
      { onConflict: "telegram_id,source,request_id", ignoreDuplicates: true },
    );
    await supabaseAdmin.from("vip_audit_logs").insert({
      actor_telegram_id: admin.id,
      action: "reverse_vip_exp",
      before_data: { telegramId: data.targetTelegramId, vipExp: beforeExp },
      after_data: { telegramId: data.targetTelegramId, vipExp: afterExp, vip: afterVip },
      note: data.reason,
    });
    return { ok: true, afterExp, afterVip };
  });