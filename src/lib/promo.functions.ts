import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import { botCall } from "./promo.server";
import type { PromoPack } from "@/game/core/promoPack";

const init = z.string().min(1).max(4096);
const packId = z.string().regex(/^[a-z0-9-]{2,40}$/);

async function session(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { user, token, supabaseAdmin };
}
async function admin(initData: string) {
  const s = await session(initData);
  const { data } = await s.supabaseAdmin.from("admin_telegram_users").select("telegram_id").eq("telegram_id", s.user.id).maybeSingle();
  if (!data) throw new Error("ADMIN_FORBIDDEN");
  return s;
}
const toPack = (row: Record<string, unknown>): PromoPack => ({
  id: String(row["id"]), title: String(row["title"]), heroId: (row["hero_id"] as string | null) ?? null,
  priceStars: Number(row["price_stars"]), priceTonNano: row["price_ton_nano"] ? String(row["price_ton_nano"]) : null, referenceValue: String(row["reference_value"] ?? ""),
  rewards: (row["rewards"] ?? {}) as PromoPack["rewards"], imageUrl: (row["image_url"] as string | null) ?? null,
  startsAt: String(row["starts_at"]), endsAt: String(row["ends_at"]), purchaseLimit: Number(row["purchase_limit"]),
  popupEveryHours: Number(row["popup_every_hours"]), active: Boolean(row["active"]),
});

/** Live packs for the verified player, with how many they already bought. */
export const getPromoPacks = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await session(data.initData);
    const now = new Date().toISOString();
    const { data: rows } = await supabaseAdmin.from("promo_packs").select("*").eq("active", true).lte("starts_at", now).gt("ends_at", now);
    const { data: orders } = await supabaseAdmin.from("promo_pack_orders").select("pack_id").eq("telegram_id", user.id).eq("status", "delivered");
    const bought: Record<string, number> = {};
    for (const o of orders ?? []) bought[o.pack_id] = (bought[o.pack_id] ?? 0) + 1;
    return { serverNow: Date.now(), packs: (rows ?? []).map((r) => ({ ...toPack(r), purchased: bought[r.id] ?? 0 })) };
  });

/** Creates a pending order and a Telegram Stars invoice; rewards come only from the payment webhook. */
export const createPromoInvoice = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, packId }).parse(d))
  .handler(async ({ data }) => {
    const { user, token, supabaseAdmin } = await session(data.initData);
    const { data: cfg } = await supabaseAdmin.from("promo_packs").select("price_stars").eq("id", data.packId).maybeSingle();
    if (!cfg || Number(cfg.price_stars) <= 0) throw new Error("promo.unavailable");
    const { data: order, error } = await supabaseAdmin.rpc("promo_pack_create_order", { p_telegram_id: user.id, p_pack_id: data.packId });
    if (error) throw new Error(error.message.match(/promo\.[a-z_]+/)?.[0] ?? "promo.failed");
    const o = order as { orderId: string; stars: number; title: string };
    const link = await botCall<string>(token, "createInvoiceLink", {
      title: o.title.slice(0, 32), description: "Idle Multiverse", payload: o.orderId, currency: "XTR", prices: [{ label: o.title.slice(0, 32), amount: o.stars }],
    });
    return { link, orderId: o.orderId };
  });

/** Order status for the buyer only; returns the fresh save once delivered. */
export const getPromoOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await session(data.initData);
    const { data: order } = await supabaseAdmin.from("promo_pack_orders").select("status").eq("id", data.orderId).eq("telegram_id", user.id).maybeSingle();
    if (!order) throw new Error("promo.order_mismatch");
    if (order.status !== "delivered") return { status: order.status, stateJson: null };
    const { data: save } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", user.id).single();
    return { status: order.status, stateJson: JSON.stringify(save?.data ?? {}) };
  });

export const getAdminPromoPacks = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await admin(data.initData);
    const { data: rows } = await supabaseAdmin.from("promo_packs").select("*").order("created_at", { ascending: false });
    const { data: orders } = await supabaseAdmin.from("promo_pack_orders").select("pack_id,telegram_id,stars,status,paid_at,game_saves:telegram_id(player_name)").neq("status", "pending").order("paid_at", { ascending: false }).limit(500);
    return {
      packs: (rows ?? []).map(toPack),
      sales: (orders ?? []).map((o) => ({ packId: o.pack_id, telegramId: Number(o.telegram_id), stars: o.stars, status: o.status, paidAt: o.paid_at, player: (o.game_saves as { player_name?: string } | null)?.player_name ?? "" })),
    };
  });

const rewardsSchema = z.object({
  diamonds: z.number().int().min(0).max(10_000_000).optional(), gold: z.number().int().min(0).max(1_000_000_000).optional(),
  potions: z.record(z.string().regex(/^[a-z]{2,20}$/), z.number().int().min(0).max(10_000)).optional(),
  materials: z.record(z.string().regex(/^[a-z_]{2,30}$/), z.number().int().min(0).max(100_000)).optional(),
});
export const saveAdminPromoPack = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, pack: z.object({
    id: packId, title: z.string().min(1).max(60), heroId: z.string().max(64).nullable(), priceStars: z.number().int().min(0).max(100_000),
    referenceValue: z.string().max(30), rewards: rewardsSchema, imageUrl: z.string().url().max(500).nullable(),
    startsAt: z.string().datetime(), endsAt: z.string().datetime(), purchaseLimit: z.number().int().min(1).max(100),
    popupEveryHours: z.number().int().min(1).max(720), active: z.boolean(),
  }) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await admin(data.initData);
    const p = data.pack;
    const { error } = await supabaseAdmin.from("promo_packs").upsert({
      id: p.id, title: p.title, hero_id: p.heroId, price_stars: p.priceStars, reference_value: p.referenceValue, rewards: p.rewards,
      image_url: p.imageUrl, starts_at: p.startsAt, ends_at: p.endsAt, purchase_limit: p.purchaseLimit, popup_every_hours: p.popupEveryHours,
      active: p.active, updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("promo.failed");
    return { ok: true };
  });
