import { describe, expect, it } from "vitest";
import { HERO_LEVEL_COSTS, heroLevelCost, heroUpgradeQuote } from "./heroLeveling";

describe("approved dual-resource hero leveling", () => {
  for (const anchor of HERO_LEVEL_COSTS) {
    it(`uses ${anchor.gold} Gold and ${anchor.exp} EXP at level ${anchor.level}`, () => {
      expect(heroLevelCost(anchor.level)).toEqual({ gold: anchor.gold, exp: anchor.exp });
    });
  }
  it("interpolates proportionally between approved anchor levels", () => {
    expect(heroLevelCost(15)).toEqual({ gold: 1_400, exp: 700 });
  });
  it("quotes one level with both resources", () => {
    expect(heroUpgradeQuote(1, 1, 100, 50)).toMatchObject({ to: 2, levels: 1, gold: 100, exp: 50, canUpgrade: true });
  });
  it("quotes five consecutive levels without a discount", () => {
    expect(heroUpgradeQuote(10, 5, 10_000, 10_000)).toMatchObject({ to: 15, levels: 5, gold: 5_200, exp: 2_600 });
  });
  it("quotes ten consecutive levels without a discount", () => {
    expect(heroUpgradeQuote(10, 10, 100_000, 100_000)).toMatchObject({ to: 20, levels: 10, gold: 13_400, exp: 6_700 });
  });
  it("MAX stops at the level affordable with both balances", () => {
    expect(heroUpgradeQuote(10, "max", 100_000, 400)).toMatchObject({ to: 11, levels: 1, gold: 800, exp: 400 });
  });
  it("rejects insufficient gold independently", () => {
    expect(heroUpgradeQuote(1, 1, 99, 50)).toMatchObject({ missingGold: 1, missingExp: 0, canUpgrade: false });
  });
  it("rejects insufficient EXP independently", () => {
    expect(heroUpgradeQuote(1, 1, 100, 49)).toMatchObject({ missingGold: 0, missingExp: 1, canUpgrade: false });
  });
  it("keeps the existing level cap at 200", () => {
    expect(heroUpgradeQuote(199, 10, 1_000_000, 1_000_000)).toMatchObject({ to: 200, levels: 1 });
    expect(heroUpgradeQuote(200, "max", 1_000_000, 1_000_000).canUpgrade).toBe(false);
  });
  it("does not reset a legacy level above the cap", () => {
    expect(heroUpgradeQuote(210, 1, 1_000_000, 1_000_000)).toMatchObject({ from: 210, to: 210, levels: 0, canUpgrade: false });
  });
});