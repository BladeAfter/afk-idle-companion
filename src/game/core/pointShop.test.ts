import { describe, expect, it } from "vitest";
import { arenaHonor, guildBattleCoins, nextWeeklyReset, offerVisible, type PointShopOffer } from "./pointShop";

const offer = (id: string, sort: number, rotation: PointShopOffer["rotation"] = "daily"): PointShopOffer => ({
  id, shop: "arena", rotation, rotationGroup: rotation === "daily" || rotation === "weekly" ? "g" : null,
  itemKind: "potion", itemRef: "basic", quantity: 10, price: 250, weeklyLimit: 5, vipRequired: 0, sort, active: true,
});

describe("point shop rules", () => {
  it("gives 100 honor for a win and 60 for a valid loss", () => {
    expect(arenaHonor(true, 1000, 900)).toBe(100);
    expect(arenaHonor(false, 1000, 900)).toBe(60);
  });
  it("gives no honor against a defense far weaker than the attacker", () => {
    expect(arenaHonor(true, 10_000, 1_000)).toBe(0);
  });
  it("pays guild coins only for effective participation", () => {
    expect(guildBattleCoins("raid", false, 0)).toBe(0);
    expect(guildBattleCoins("raid", false, 1)).toBe(50);
    expect(guildBattleCoins("war", true, 1)).toBe(50);
    expect(guildBattleCoins("war", false, 1)).toBe(25);
  });
  it("shows exactly one offer of a daily rotation group per UTC day", () => {
    const all = [offer("a", 1), offer("b", 2), offer("c", 3)];
    for (const day of [0, 1, 2, 3, 400]) {
      const now = day * 86_400_000 + 5;
      expect(all.filter((o) => offerVisible(o, all, now))).toHaveLength(1);
    }
    expect(offerVisible(offer("p", 0, "permanent"), all, 0)).toBe(true);
  });
  it("renews weekly offers on Monday 00:00 UTC", () => {
    const sunday = Date.UTC(2026, 11, 6, 22, 0);
    expect(new Date(nextWeeklyReset(sunday)).toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });
});
