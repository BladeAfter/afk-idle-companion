import { describe, expect, it } from "vitest";
import {
  DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
  enhancedEquipmentStat,
  enhancementGoldCost,
  enhancementStoneCost,
  quoteDismantleRefund,
  quoteEquipmentAscension,
  quoteEquipmentEnhancement,
  simulateEquipmentEnhancementCosts,
  type EnhancementResources,
} from "./equipmentEnhancement";

const resources = (overrides: Partial<EnhancementResources> = {}): EnhancementResources => ({
  gold: 1_000_000_000,
  basicStone: 1_000_000,
  advancedStone: 1_000_000,
  supremeStone: 1_000_000,
  ascensionRune: 1_000_000,
  ...overrides,
});

describe("equipment enhancement economy", () => {
  it("uses the approved progressive Gold formula", () => {
    expect(enhancementGoldCost("n", 0)).toBe(1_000);
    expect(enhancementGoldCost("n", 10)).toBe(2_200);
    expect(enhancementGoldCost("lr", 199)).toBe(1_753_240);
  });

  it("uses one additional stone every ten current levels", () => {
    expect([0, 9, 10, 19, 20, 39, 199].map(enhancementStoneCost)).toEqual([1, 1, 2, 2, 3, 4, 20]);
  });

  it("sums every real level in a +10 quote", () => {
    const quote = quoteEquipmentEnhancement(
      { rarity: "n", level: 0, stars: 1 },
      { mode: "fixed", levels: 10 },
      resources(),
    );
    const expected = Array.from({ length: 10 }, (_, level) => enhancementGoldCost("n", level))
      .reduce((sum, value) => sum + value, 0);
    expect(quote.levels).toBe(10);
    expect(quote.goldCost).toBe(expected);
    expect(quote.goldCost).not.toBe(enhancementGoldCost("n", 0) * 10);
    expect(quote.materialCost).toBe(10);
  });

  it("never ascends automatically at the current star cap", () => {
    const quote = quoteEquipmentEnhancement(
      { rarity: "r", level: 20, stars: 1 },
      { mode: "max" },
      resources(),
    );
    expect(quote.nextLevel).toBe(25);
    expect(quote.blockedByStar).toBe(false);
    const blocked = quoteEquipmentEnhancement(
      { rarity: "r", level: 25, stars: 1 },
      { mode: "fixed", levels: 1 },
      resources(),
    );
    expect(blocked.canApply).toBe(false);
    expect(blocked.blockedByStar).toBe(true);
  });

  it("calculates the maximum affordable levels without overspending", () => {
    const quote = quoteEquipmentEnhancement(
      { rarity: "n", level: 0, stars: 1 },
      { mode: "max" },
      resources({ gold: 3_200, basicStone: 2 }),
    );
    expect(quote.levels).toBe(2);
    expect(quote.goldCost).toBe(3_184);
    expect(quote.materialCost).toBe(2);
    expect(quote.canApply).toBe(true);
  });

  it("rejects fixed upgrades when resources are insufficient", () => {
    const quote = quoteEquipmentEnhancement(
      { rarity: "n", level: 0, stars: 1 },
      { mode: "fixed", levels: 1 },
      resources({ gold: 999 }),
    );
    expect(quote.canApply).toBe(false);
    expect(quote.enoughGold).toBe(false);
    expect(quote.goldCost).toBe(1_000);
  });

  it("requires the star cap, Gold and runes for ascension without resetting level", () => {
    const item = { rarity: "ssr" as const, level: 25, stars: 1 };
    const quote = quoteEquipmentAscension(item, resources());
    expect(quote).toMatchObject({ goldCost: 20_000, runeCost: 2, nextStars: 2, canApply: true });
    const nextCap = quoteEquipmentEnhancement(
      { ...item, stars: 2 },
      { mode: "fixed", levels: 1 },
      resources(),
    );
    expect(nextCap.currentLevel).toBe(25);
    expect(nextCap.nextLevel).toBe(26);
    expect(quoteEquipmentAscension({ ...item, level: 24 }, resources()).reason).toBe("level_required");
  });

  it("grows real stats linearly and preserves decimal improvements", () => {
    expect(enhancedEquipmentStat(6, 0, 1)).toBe(6);
    expect(enhancedEquipmentStat(6, 1, 1)).toBeCloseTo(6.15, 10);
    expect(enhancedEquipmentStat(6, 10, 1)).toBeCloseTo(7.5, 10);
    expect(enhancedEquipmentStat(6, 20, 1)).toBeCloseTo(9, 10);
    expect(enhancedEquipmentStat(6, 30, 1)).toBeCloseTo(10.5, 10);
    expect(enhancedEquipmentStat(100, 10, 2)).toBeCloseTo(135, 10);
  });

  it("floors dismantle refunds and never creates Diamonds", () => {
    expect(quoteDismantleRefund(1_001, 11)).toEqual({ gold: 600, stones: 7 });
    expect(Object.keys(quoteDismantleRefund(1_001, 11))).not.toContain("diamonds");
  });

  it("matches the simulated total investment for every rarity", () => {
    const totals = simulateEquipmentEnhancementCosts();
    expect(totals.n.totalGold).toBe(99_026);
    expect(totals.r.totalGold).toBe(472_062);
    expect(totals.sr.totalGold).toBe(1_814_464);
    expect(totals.ssr.totalGold).toBe(7_357_621);
    expect(totals.ur.totalGold).toBe(33_294_630);
    expect(totals.lr.totalGold).toBe(124_538_042);
    expect(DEFAULT_EQUIPMENT_ENHANCEMENT_RULES.rarities.lr.maxLevel).toBe(200);
  });
});
