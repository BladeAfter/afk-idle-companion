import { describe, expect, it } from "vitest";
import { shouldShowPromoPopup, type LivePromoPack } from "./promoPack";
const now = Date.parse("2026-12-07T12:00:00Z");
const pack: LivePromoPack = { id: "astra-exclusive", title: "x", heroId: "bc-asta", priceStars: 400, priceTonNano: "3000000000", referenceValue: "3 TON", rewards: {}, imageUrl: null, startsAt: "2026-12-07T00:00:00Z", endsAt: "2026-12-14T00:00:00Z", purchaseLimit: 1, popupEveryHours: 24, active: true, purchased: 0 };
describe("promo popup", () => {
  it("shows once per day", () => {
    expect(shouldShowPromoPopup(pack, now, null, false)).toBe(true);
    expect(shouldShowPromoPopup(pack, now, now - 3_600_000, false)).toBe(false);
    expect(shouldShowPromoPopup(pack, now, now - 25 * 3_600_000, false)).toBe(true);
  });
  it("never after purchase, opt-out or expiry", () => {
    expect(shouldShowPromoPopup({ ...pack, purchased: 1 }, now, null, false)).toBe(false);
    expect(shouldShowPromoPopup(pack, now, null, true)).toBe(false);
    expect(shouldShowPromoPopup(pack, Date.parse("2026-12-15T00:00:00Z"), null, false)).toBe(false);
  });
});
