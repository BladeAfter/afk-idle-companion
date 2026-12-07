import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { marketOffer } from "@/game/core/market";
import { verifyInitData } from "./telegram.server";

/** Telegram-verified purchase. Prices and rewards are enforced again by the atomic database function. */
export const purchaseMarketOfferCloud = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({
    initData: z.string().min(1).max(4096),
    offerId: z.string().regex(/^[a-z0-9-]{1,64}$/),
    quantity: z.number().int().min(1).max(99),
    requestId: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/),
  }).parse(input))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("Telegram not configured");
    const user = await verifyInitData(data.initData, token);
    if (!user) throw new Error("Invalid Telegram session");
    if (!marketOffer(data.offerId)) throw new Error("Invalid market offer");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.rpc("purchase_market_offer", {
      p_telegram_id: user.id,
      p_offer_id: data.offerId,
      p_quantity: data.quantity,
      p_request_id: data.requestId,
    });
    if (error) {
      const message = error.message.match(/shop\.[a-z_]+/)?.[0] ?? (error.message.includes("INSUFFICIENT_DIAMONDS") ? "Diamantes insuficientes" : "A compra não pôde ser concluída");
      throw new Error(message);
    }
    return { data: JSON.stringify(saved) };
  });
