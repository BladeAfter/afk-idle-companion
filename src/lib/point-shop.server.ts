import type { Database } from "@/integrations/supabase/types";
import {
  nextDailyReset, nextWeeklyReset, offerVisible, shopCurrency,
  type PointCurrency, type PointLedgerEntry, type PointShopOffer, type PointShopView,
} from "@/game/core/pointShop";
import { effectiveVipLevel } from "@/game/core/vip";

type OfferRow = Database["public"]["Tables"]["point_shop_offers"]["Row"];
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

const toOffer = (row: OfferRow): PointShopOffer => ({
  id: row.id, shop: row.shop as PointShopOffer["shop"], rotation: row.rotation as PointShopOffer["rotation"],
  rotationGroup: row.rotation_group, itemKind: row.item_kind as PointShopOffer["itemKind"], itemRef: row.item_ref,
  quantity: row.quantity, price: row.price, weeklyLimit: row.weekly_limit, vipRequired: row.vip_required,
  sort: row.sort, active: row.active,
});

const weekStart = (now: number) => {
  const d = new Date(nextWeeklyReset(now) - 7 * 86_400_000);
  return d.toISOString().slice(0, 10);
};
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

export function pointBalances(save: Record<string, unknown>): Record<PointCurrency, number> {
  const guild = save["guildEconomy"] as { coins?: unknown } | undefined;
  return { honor: num(save["honorPoints"]), guild: num(guild?.coins) };
}

/** Full store view: visible offers, this player's weekly stock, VIP locks, balances and recent history. */
export async function buildPointShopView(telegramId: number | null, now = Date.now()): Promise<PointShopView> {
  const db = await admin();
  const { data: rows, error } = await db.from("point_shop_offers").select("*").order("sort");
  if (error) throw new Error("point.failed");
  const all = (rows ?? []).map(toOffer);
  const visible = all.filter((offer) => offerVisible(offer, all, now));
  let vip = 0;
  let balances: Record<PointCurrency, number> = { honor: 0, guild: 0 };
  const earnedToday: Record<PointCurrency, number> = { honor: 0, guild: 0 };
  const bought = new Map<string, number>();
  let history: PointLedgerEntry[] = [];
  if (telegramId !== null) {
    const day = new Date(now).toISOString().slice(0, 10);
    const [save, purchases, ledger, today] = await Promise.all([
      db.from("game_saves").select("data").eq("telegram_id", telegramId).maybeSingle(),
      db.from("point_shop_purchases").select("offer_id").eq("telegram_id", telegramId).eq("week_start", weekStart(now)),
      db.from("point_currency_ledger").select("currency, source, delta, balance_after, created_at, note")
        .eq("telegram_id", telegramId).neq("delta", 0).order("created_at", { ascending: false }).limit(30),
      db.from("point_currency_ledger").select("currency, delta").eq("telegram_id", telegramId).eq("day", day).gt("delta", 0),
    ]);
    if (save.error || purchases.error || ledger.error || today.error) throw new Error("point.failed");
    const data = (save.data?.data ?? {}) as Record<string, unknown>;
    vip = effectiveVipLevel(num(data["vip"]), num(data["vipExp"]));
    balances = pointBalances(data);
    for (const row of purchases.data ?? []) bought.set(row.offer_id, (bought.get(row.offer_id) ?? 0) + 1);
    for (const row of today.data ?? []) earnedToday[row.currency as PointCurrency] += row.delta;
    history = (ledger.data ?? []).map((row) => ({
      currency: row.currency as PointCurrency, source: row.source, delta: row.delta,
      balanceAfter: Number(row.balance_after), at: row.created_at, note: row.note,
    }));
  }
  return {
    guest: telegramId === null, vip, balances, earnedToday, history,
    offers: visible.map((offer) => {
      const used = bought.get(offer.id) ?? 0;
      return { ...offer, bought: used, remaining: Math.max(0, offer.weeklyLimit - used), locked: vip < offer.vipRequired };
    }),
    dailyResetAt: new Date(nextDailyReset(now)).toISOString(),
    weeklyResetAt: new Date(nextWeeklyReset(now)).toISOString(),
  };
}

export { shopCurrency };

/** Credits Honor Points or Guild Coins once per reference; the database applies daily caps and anti-farming rules. */
export async function awardPoints(telegramId: number, currency: PointCurrency, source: string, amount: number, ref: string, counterparty?: number) {
  const db = await admin();
  const { data, error } = await db.rpc("point_award", {
    p_telegram_id: telegramId, p_currency: currency, p_source: source,
    p_amount: Math.max(0, Math.min(500, Math.floor(amount))), p_ref: ref.slice(0, 120),
    ...(counterparty === undefined ? {} : { p_counterparty: counterparty }),
  });
  if (error) {
    console.error("point_award failed", error.message);
    return { granted: 0, duplicate: false };
  }
  const result = (data ?? {}) as { granted?: number; duplicate?: boolean };
  return { granted: Number(result.granted ?? 0), duplicate: result.duplicate === true };
}
