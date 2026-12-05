import { describe, expect, it } from "vitest";
import { canBuyMarketOffer, FRAGMENT_BUNDLE, MARKET_OFFERS, marketOffer, marketTotal } from "./market";

describe("market economy", () => {
  it("prices the special fragment bundle at exactly 100000 gems without enabling purchases", () => {
    expect(FRAGMENT_BUNDLE.diamonds).toBe(100_000);
    expect(FRAGMENT_BUNDLE.available).toBe(false);
  });
  it("keeps the four existing prices unchanged", () => {
    expect(MARKET_OFFERS.map((o) => [o.id, o.diamonds, o.gold, o.energy])).toEqual([
      ["gold-100k", 100, 100000, 0], ["gold-1200k", 1000, 1200000, 0],
      ["energy-60", 50, 0, 60], ["energy-240", 180, 0, 240],
    ]);
  });

  it("calculates totals from the unit price, never the client total", () => {
    expect(marketTotal(marketOffer("gold-100k")!, 3)).toBe(300);
  });

  it("rejects insufficient diamonds and quantities outside 1–99", () => {
    const offer = marketOffer("energy-60")!;
    expect(canBuyMarketOffer(offer, 1, 49)).toBe(false);
    expect(canBuyMarketOffer(offer, 1, 50)).toBe(true);
    expect(canBuyMarketOffer(offer, 0, 5000)).toBe(false);
    expect(canBuyMarketOffer(offer, 100, 5000)).toBe(false);
  });
});
