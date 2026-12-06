import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { VIP_MAX_LEVEL } from "@/game/core/vip";
import { clientGameSnapshot } from "./economy-policy";
import { verifyInitData } from "./telegram.server";

const initSchema = z.string().min(1).max(4096);
const requestSchema = z.string().regex(/^[a-zA-Z0-9-]{8,80}$/);

async function authTelegram(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram não configurado");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Sessão do Telegram inválida");
  return user;
}

export interface VipLedgerRow {
  id: string;
  source: string;
  diamondsSpent: number;
  vipExpDelta: number;
  vipExpAfter: number;
  vipLevelAfter: number;
  createdAt: string;
}

/** Direct VIP unlock: atomically charges only (requiredExp - currentExp) and never double-credits. */
export const buyVipDirectCloud = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      initData: initSchema,
      targetLevel: z.number().int().min(1).max(VIP_MAX_LEVEL),
      requestId: requestSchema,
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const user = await authTelegram(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.rpc("vip_direct_purchase", {
      p_telegram_id: user.id,
      p_target_level: data.targetLevel,
      p_request_id: data.requestId,
    });
    if (error) {
      if (error.message.includes("INSUFFICIENT_DIAMONDS")) throw new Error("Diamantes insuficientes");
      if (error.message.includes("VIP_ALREADY_UNLOCKED")) throw new Error("VIP já desbloqueado");
      throw new Error("A compra não pôde ser concluída");
    }
    return { data: JSON.stringify(clientGameSnapshot((saved ?? {}) as Record<string, unknown>)) };
  });

/** One-time VIP gift claim per level, enforced atomically in Postgres. */
export const claimVipGiftCloud = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      initData: initSchema,
      level: z.number().int().min(1).max(VIP_MAX_LEVEL),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const user = await authTelegram(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.rpc("vip_claim_gift", {
      p_telegram_id: user.id,
      p_vip_level: data.level,
    });
    if (error) {
      if (error.message.includes("VIP_GIFT_ALREADY_CLAIMED")) throw new Error("Presente VIP já resgatado");
      if (error.message.includes("VIP_LEVEL_REQUIRED")) throw new Error("Nível VIP insuficiente");
      throw new Error("Não foi possível resgatar o presente VIP");
    }
    return { data: JSON.stringify(clientGameSnapshot((saved ?? {}) as Record<string, unknown>)) };
  });

/** Audited personal VIP EXP history for the verified Telegram player. */
export const getVipHistory = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: initSchema }).parse(input))
  .handler(async ({ data }): Promise<{ entries: VipLedgerRow[] }> => {
    const user = await authTelegram(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("vip_exp_ledger")
      .select("id, source, diamonds_spent, vip_exp_delta, vip_exp_after, vip_level_after, created_at")
      .eq("telegram_id", user.id)
      .order("created_at", { ascending: false })
      .limit(25);
    if (error) throw new Error("Não foi possível ler o progresso");
    return {
      entries: (rows ?? []).map((row) => ({
        id: row.id,
        source: row.source,
        diamondsSpent: Number(row.diamonds_spent),
        vipExpDelta: Number(row.vip_exp_delta),
        vipExpAfter: Number(row.vip_exp_after),
        vipLevelAfter: row.vip_level_after,
        createdAt: row.created_at,
      })),
    };
  });