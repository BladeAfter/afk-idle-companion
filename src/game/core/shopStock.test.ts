import { describe, expect, it } from "vitest";
import { SHOP_DAILY_LIMITS, goldEnergyDailyLimit, shopProductSchema, stockRemaining, stockCountdown } from "./shopStock";
const product = shopProductSchema.parse({ id: "potion-basic", shop: "general", item_kind: "potion", item_ref: "basic", currency: "diamonds", price: 200, quantity: 20, daily_limit: 10, weekly_limit: 12, monthly_limit: 20, shared_key: null, active: true, deliverable: true, min_level: 1, min_stage: 1, min_tower: 0, vip_required: 0 });
describe("official per-player stock", () => {
  it("Gold and Energy allow 3 buys at VIP 0 and +1 per VIP level through 18 at VIP 15", () => {
    expect(Array.from({ length: 16 }, (_, vip) => goldEnergyDailyLimit(vip))).toEqual([3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]);
  });
  for (const [id, limit] of Object.entries({ basic: 10, medium: 5, advanced: 3, asc: 3, awk: 2, book: 2, ess: 3, frag: 1, chest: 1, armor: 1, ticket: 2, special: 1 })) {
    it(`${id} has the approved daily package limit ${limit}`, () => { expect(SHOP_DAILY_LIMITS[id as keyof typeof SHOP_DAILY_LIMITS]).toBe(limit); });
  }
  it("counts packages, not delivered items", () => { expect(stockRemaining({ ...product, dailyUsed: 8 })).toBe(2); });
  it("weekly limits cannot be bypassed by daily renewal", () => { expect(stockRemaining({ ...product, dailyUsed: 0, weeklyUsed: 12 })).toBe(0); });
  it("monthly limits also apply", () => { expect(stockRemaining({ ...product, monthlyUsed: 20 })).toBe(0); });
  it("never displays negative stock after an admin lowers a cap", () => { expect(stockRemaining({ ...product, dailyUsed: 15 })).toBe(0); });
  it("resets at server midnight UTC without phone-clock input", () => {
    expect(stockCountdown("2026-12-07T23:59:50Z", "2026-12-08T00:00:00Z", 9000)).toEqual({ expired: false, label: "00:00:01" });
    expect(stockCountdown("2026-12-07T23:59:50Z", "2026-12-08T00:00:00Z", 10000).expired).toBe(true);
  });
});