import { describe, expect, it } from "vitest";
import { ECONOMY_PROPOSAL as p } from "./economyProposal";
import { basicSummonCost } from "./economy";
import { starAscensionCost } from "./stars";

describe("inactive economy proposal", () => {
  it("keeps proposed costs disabled and live star/basic costs unchanged", () => {
    expect(p.active).toBe(false);
    expect(basicSummonCost(10)).toBe(900_000);
    expect(starAscensionCost(1)?.gold).toBe(1000);
  });
  it("records all nine requested star transitions without adding levels", () => {
    expect(p.stars.map(row => [row.from, row.materials, row.gold])).toEqual([
      [1,20,20000], [2,30,40000], [3,50,75000], [4,75,125000], [5,100,200000],
      [6,150,300000], [7,220,450000], [8,300,675000], [9,400,1000000],
    ]);
  });
  it("records total daily production rather than one allowance per activity", () => {
    expect(p.dailyGold).toEqual({ beginner: 150000, intermediate: 450000, advanced: 1000000 });
    expect(p.spendingTargets).toEqual({ temple:.25, heroLevels:.30, equipment:.25, basicSummon:.15, other:.05 });
  });
  it("keeps TON conversion and proposed irreversible gold offers explicit", () => {
    expect(p.gemsPerTon).toBe(10000);
    expect(p.goldOffers).toEqual([{ gems:100,gold:100000 },{ gems:1000,gold:1000000 },{ gems:10000,gold:10000000 }]);
    expect(p.basicSummon).toEqual({ singleGold:100000,tenGold:800000 });
  });
});