import { shopViewSchema } from "@/game/core/shopStock";
import { verifyInitData } from "./telegram.server";
import { clientGameSnapshot } from "./economy-policy";

export async function shopUser(initData: string, token: string | undefined, adminOnly = false) {
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  if (adminOnly) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("admin_telegram_users").select("telegram_id").eq("telegram_id", user.id).maybeSingle();
    if (error || !data) throw new Error("shop.forbidden");
  }
  return user;
}
export async function readShopStock(userId: number | null) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("shop_player_view", userId === null ? {} : { p_user: userId });
  if (error) throw new Error("shop.failed");
  return shopViewSchema.parse(data);
}
export async function executeShopPurchase(userId: number, productId: string, requestId: string, packages = 1) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("shop_purchase", { p_telegram_id: userId, p_product_id: productId, p_packages: packages, p_request_id: requestId });
  if (error) throw new Error(error.message.match(/shop\.[a-z_]+/)?.[0] ?? "shop.failed");
  return clientGameSnapshot((data ?? {}) as Record<string, unknown>);
}