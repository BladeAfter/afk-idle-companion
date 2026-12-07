import { describe, expect, it } from "vitest";
import { MARKET_PRODUCT_RULES, marketProductAvailable, marketProductMatches, type MarketProductRule } from "./marketCatalog";
import type { ShopProduct } from "./shopStock";

function product(rule: MarketProductRule, patch: Partial<ShopProduct> = {}): ShopProduct {
  return {
    id: rule.id, shop: rule.id === "fragment-bundle" ? "special" : "general",
    item_kind: rule.itemKind, item_ref: rule.itemRef, currency: rule.currency,
    price: rule.price, quantity: rule.quantity, daily_limit: 1, weekly_limit: null,
    monthly_limit: null, shared_key: null, active: true, deliverable: true,
    min_level: 1, min_stage: 1, min_tower: 0, vip_required: 0, vip_daily_step: 0,
    dailyUsed: 0, weeklyUsed: 0, monthlyUsed: 0, locked: false, ...patch,
  };
}

describe("approved Market deliveries", () => {
  it.each([
    ["ref-frag", "clover-9", 500_000, 10, "gold"],
    ["ref-asc", "clover-6", 120_000, 10, "gold"],
    ["ref-awk", "clover-10", 350_000, 5, "gold"],
    ["ref-book", "clover-11", 750_000, 1, "gold"],
    ["ref-gold", "gold", 5_000, 500_000, "diamonds"],
    ["fragment-bundle", "clover-9", 100_000, 50, "diamonds"],
  ] as const)("%s keeps its approved hero/resource, price, quantity and currency", (id, itemRef, price, quantity, currency) => {
    const rule = MARKET_PRODUCT_RULES[id];
    expect([rule.itemRef, rule.price, rule.quantity, rule.currency]).toEqual([itemRef, price, quantity, currency]);
    expect(marketProductAvailable(product(rule), rule)).toBe(true);
  });

  it("refuses mismatched or inactive server offers instead of charging for another reward", () => {
    const rule = MARKET_PRODUCT_RULES["ref-frag"];
    expect(marketProductMatches(product(rule, { item_ref: "bc-asta" }), rule)).toBe(false);
    expect(marketProductAvailable(product(rule, { active: false }), rule)).toBe(false);
    expect(marketProductAvailable(product(rule, { deliverable: false }), rule)).toBe(false);
  });
});
