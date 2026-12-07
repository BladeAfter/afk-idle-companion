import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import { clientGameSnapshot } from "./economy-policy";
import { POINT_RULES } from "@/game/core/pointShop";

async function telegramUser(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  return user;
}

/** Store catalog for everyone; balances, stock and history only for a verified Telegram player. */
export const getPointShop = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: z.string().max(4096).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { buildPointShopView } = await import("./point-shop.server");
    const user = data.initData ? await telegramUser(data.initData) : null;
    return buildPointShopView(user?.id ?? null);
  });

const ERRORS: Record<string, string> = {
  INSUFFICIENT_POINTS: "point.insufficient",
  WEEKLY_LIMIT: "point.sold_out",
  VIP_REQUIRED: "point.vip_required",
  OFFER_UNAVAILABLE: "point.unavailable",
};

export const buyPointOffer = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({
    initData: z.string().min(1).max(4096),
    offerId: z.string().regex(/^[a-z0-9-]{1,64}$/),
    requestId: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/),
  }).parse(input))
  .handler(async ({ data }) => {
    const user = await telegramUser(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildPointShopView } = await import("./point-shop.server");
    const { data: saved, error } = await supabaseAdmin.rpc("point_shop_purchase", {
      p_telegram_id: user.id, p_offer_id: data.offerId, p_request_id: data.requestId,
    });
    if (error) {
      const code = Object.keys(ERRORS).find((key) => error.message.includes(key));
      throw new Error(error.message.match(/shop\.[a-z_]+/)?.[0] ?? (code ? ERRORS[code] ?? "point.failed" : "point.failed"));
    }
    return {
      save: JSON.stringify(clientGameSnapshot((saved ?? {}) as Record<string, unknown>)),
      view: await buildPointShopView(user.id),
    };
  });

/** Daily guild check-in: 100 Guild Coins once per account per UTC day, even after changing guild. */
export const guildCheckIn = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data }) => {
    const user = await telegramUser(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member, error } = await supabaseAdmin.from("guild_members").select("guild_id").eq("telegram_id", user.id).maybeSingle();
    if (error) throw new Error("point.failed");
    if (!member) throw new Error("guild.no_membership");
    const { awardPoints, buildPointShopView } = await import("./point-shop.server");
    const day = new Date().toISOString().slice(0, 10);
    const { granted, duplicate } = await awardPoints(user.id, "guild", "checkin", POINT_RULES.guild.checkin, `checkin:${day}`);
    const { data: save } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", user.id).maybeSingle();
    return {
      granted, duplicate,
      save: JSON.stringify(clientGameSnapshot((save?.data ?? {}) as Record<string, unknown>)),
      view: await buildPointShopView(user.id),
    };
  });
