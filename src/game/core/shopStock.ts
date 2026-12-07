import { z } from "zod";

export const SHOP_DAILY_LIMITS = { basic: 10, medium: 5, advanced: 3, asc: 3, awk: 2, book: 2, ess: 3, frag: 1, chest: 1, armor: 1, ticket: 2, special: 1 } as const;
export const shopProductSchema = z.object({
  id: z.string(), shop: z.enum(["general", "arena", "guild", "special"]),
  item_kind: z.enum(["potion", "fragment", "gear", "gold", "energy", "pending"]), item_ref: z.string(),
  currency: z.enum(["gold", "diamonds", "honor", "guild"]), price: z.number().int().positive(), quantity: z.number().int().positive(),
  daily_limit: z.number().int().positive().nullable(), weekly_limit: z.number().int().positive().nullable(), monthly_limit: z.number().int().positive().nullable(),
  shared_key: z.string().nullable(), active: z.boolean(), deliverable: z.boolean(),
  min_level: z.number().int(), min_stage: z.number().int(), min_tower: z.number().int(), vip_required: z.number().int(),
  vip_daily_step: z.number().int().min(0).max(100).default(0),
  dailyUsed: z.number().default(0), weeklyUsed: z.number().default(0), monthlyUsed: z.number().default(0), locked: z.boolean().default(false),
});
export const shopViewSchema = z.object({ serverNow: z.string(), dailyResetAt: z.string(), guest: z.boolean(), products: z.array(shopProductSchema) });
export type ShopProduct = z.infer<typeof shopProductSchema>;
export type ShopView = z.infer<typeof shopViewSchema>;
export const shopPatchSchema = shopProductSchema.pick({ price: true, quantity: true, daily_limit: true, weekly_limit: true, monthly_limit: true, shared_key: true, active: true, min_level: true, min_stage: true, min_tower: true, vip_daily_step: true }).partial().extend({
  price: z.number().int().min(1).max(10_000_000).optional(), quantity: z.number().int().min(1).max(1000).optional(),
  min_level: z.number().int().min(1).max(10000).optional(), min_stage: z.number().int().min(1).max(1_000_000).optional(), min_tower: z.number().int().min(0).max(1_000_000).optional(),
  shared_key: z.string().regex(/^[a-z0-9-]{1,80}$/).nullable().optional(),
}).strict();
export const goldEnergyDailyLimit = (vip: number) => 3 + Math.min(15, Math.max(0, Math.floor(vip)));

export function stockPeriods(product: ShopProduct) {
  return ([['daily', product.daily_limit, product.dailyUsed], ['weekly', product.weekly_limit, product.weeklyUsed], ['monthly', product.monthly_limit, product.monthlyUsed]] as const)
    .flatMap(([period, limit, used]) => limit === null ? [] : [{ period, limit, remaining: Math.max(0, limit - used) }]);
}
export function stockRemaining(product: ShopProduct): number {
  return Math.min(...stockPeriods(product).map(period => period.remaining), 99);
}
/** Uses elapsed monotonic time; changing the phone clock cannot renew stock. */
export function stockCountdown(serverNow: string, resetAt: string, elapsedMs: number) {
  const seconds = Math.max(0, Math.ceil((Date.parse(resetAt) - Date.parse(serverNow) - Math.max(0, elapsedMs)) / 1000));
  return { expired: seconds === 0, label: [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(v => String(v).padStart(2, '0')).join(':') };
}