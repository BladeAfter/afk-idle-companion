import { describe, expect, it } from "vitest";
import { DEFAULT_PVE_DIFFICULTY, PROPOSED_PVE_DIFFICULTY } from "./difficulty";
import { pveDifficultySchema } from "./difficultySchema";

describe("admin difficulty configuration", () => {
  it("accepts both inactive reference and corrected simulation configurations", () => {
    expect(pveDifficultySchema.parse(DEFAULT_PVE_DIFFICULTY).active).toBe(false);
    expect(pveDifficultySchema.parse(PROPOSED_PVE_DIFFICULTY).campaign.initialPower).toBe(18000);
    expect(pveDifficultySchema.parse(PROPOSED_PVE_DIFFICULTY).tower.initialPower).toBe(25000);
  });
  it("rejects discontinuous bands and unbounded growth", () => {
    expect(() => pveDifficultySchema.parse({ ...DEFAULT_PVE_DIFFICULTY, campaign: { ...DEFAULT_PVE_DIFFICULTY.campaign, bands: [{ from: 1, to: 100, growth: 1.03 }, { from: 102, to: null, growth: 1.01 }] } })).toThrow();
    expect(() => pveDifficultySchema.parse({ ...DEFAULT_PVE_DIFFICULTY, campaign: { ...DEFAULT_PVE_DIFFICULTY.campaign, bands: [{ from: 1, to: null, growth: 1.11 }] } })).toThrow();
  });
});
