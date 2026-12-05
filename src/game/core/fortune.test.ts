import { describe, expect, it } from "vitest";
import { FORTUNE_SLOTS, fortuneCost, pickFortuneSlot, reachedMilestones } from "./fortune";
describe("fortune", () => {
  it("costs exactly 10000 diamonds for one spin", () => { expect(fortuneCost(1)).toBe(10_000); });
  it("costs exactly 85000 diamonds for ten spins", () => { expect(fortuneCost(10)).toBe(85_000); });
  it("chances total 100%", () => expect(FORTUNE_SLOTS.reduce((a, s) => a + s.chance, 0)).toBe(100));
  it("SSR hero is 1%", () => { expect(FORTUNE_SLOTS[pickFortuneSlot(0.005)]!.id).toBe("hero-ssr"); expect(FORTUNE_SLOTS[pickFortuneSlot(0.011)]!.id).toBe("shards-ssr"); });
  it("gold 100k is the top 30%", () => expect(FORTUNE_SLOTS[pickFortuneSlot(0.71)]!.id).toBe("gold-100k"));
  it("milestones at 10/30/50/100 spins", () => { expect(reachedMilestones(5, 15).map((m) => m.spins)).toEqual([10]); expect(reachedMilestones(29, 100).map((m) => m.spins)).toEqual([30, 50, 100]); });
});
