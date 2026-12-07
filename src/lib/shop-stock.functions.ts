import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { shopPatchSchema } from "@/game/core/shopStock";

export const getShopStock = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ initData: z.string().max(4096).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { shopUser, readShopStock } = await import("./shop-stock.server");
    const user = data.initData ? await shopUser(data.initData, process.env["TELEGRAM_BOT_TOKEN"]) : null;
    return readShopStock(user?.id ?? null);
  });

export const buyShopProduct = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ initData: z.string().min(1).max(4096), productId: z.string().regex(/^[a-z0-9-]{1,80}$/), requestId: z.string().uuid(), packages: z.number().int().min(1).max(99).default(1) }).parse(input))
  .handler(async ({ data }) => {
    const { shopUser, executeShopPurchase, readShopStock } = await import("./shop-stock.server");
    const user = await shopUser(data.initData, process.env["TELEGRAM_BOT_TOKEN"]);
    const save = await executeShopPurchase(user.id, data.productId, data.requestId, data.packages);
    return { save: JSON.stringify(save), view: await readShopStock(user.id) };
  });

export const getAdminShopDashboard = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ initData: z.string().min(1).max(4096), productId: z.string().max(80).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { shopUser, readShopStock } = await import("./shop-stock.server");
    const user = await shopUser(data.initData, process.env["TELEGRAM_BOT_TOKEN"], true);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin.from("shop_purchase_receipts").select("*").order("created_at", { ascending: false }).limit(200);
    if (data.productId) query = query.eq("product_id", data.productId);
    const [receipts, audit, view, metrics] = await Promise.all([query, supabaseAdmin.from("shop_admin_audit").select("*").order("created_at", { ascending: false }).limit(50), readShopStock(null), supabaseAdmin.rpc("shop_admin_metrics", { p_actor: user.id })]);
    if (receipts.error || audit.error || metrics.error) throw new Error("shop.failed");
    return { view, receipts: receipts.data ?? [], audit: audit.data ?? [], metrics: z.array(z.object({ product_id: z.string(), currency: z.string(), purchases: z.coerce.number(), spent: z.coerce.number() })).parse(metrics.data) };
  });

export const updateAdminShopProduct = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ initData: z.string().min(1).max(4096), productId: z.string().regex(/^[a-z0-9-]{1,80}$/), patch: shopPatchSchema, reset: z.boolean().default(false), reason: z.string().trim().min(3).max(300), requestId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { shopUser } = await import("./shop-stock.server");
    const user = await shopUser(data.initData, process.env["TELEGRAM_BOT_TOKEN"], true);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("shop_admin_mutate", { p_actor: user.id, p_product: data.productId, p_patch: data.patch, p_reset: data.reset, p_reason: data.reason, p_request: data.requestId });
    if (error) throw new Error(error.message.match(/shop\.[a-z_]+/)?.[0] ?? "shop.failed");
    return { ok: true };
  });