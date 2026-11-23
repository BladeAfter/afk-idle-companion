import { describe, expect, it } from "vitest";
import { effectiveHeroLevel, normalizeResonance, resonanceReferenceLevel, resonanceTeam } from "./resonance";

const levels = { asta: 12, yuno: 40, noelle: 7, yami: 25, luck: 1, magna: 1 };
const ids = new Set(Object.keys(levels));

describe("Temple resonance", () => {
  it("uses the highest permanent level of the current formation", () => {
    const team = resonanceTeam(levels, ["asta", "yuno", "noelle", null, null], [...ids]);
    expect(resonanceReferenceLevel({ heroIds: ["luck"], teamIds: team }, levels)).toBe(40);
  });

  it("raises only selected heroes temporarily and never writes their permanent levels", () => {
    const before = structuredClone(levels);
    const resonance = { heroIds: ["luck"], teamIds: ["asta", "yuno"] };
    expect(effectiveHeroLevel("luck", resonance, levels)).toBe(40);
    expect(effectiveHeroLevel("magna", resonance, levels)).toBe(1);
    expect(levels).toEqual(before);
  });

  it("never lowers a selected hero whose permanent level is above the team reference", () => {
    expect(effectiveHeroLevel("yuno", { heroIds: ["yuno"], teamIds: ["asta", "noelle"] }, levels)).toBe(40);
  });

  it("uses the five highest permanent levels when no formation exists", () => {
    expect(resonanceTeam(levels, [null, null, null, null, null], [...ids])).toEqual(["yuno", "yami", "asta", "noelle", "luck"]);
  });

  it("removes duplicate and unknown heroes without imposing a selection slot limit", () => {
    const result = normalizeResonance({ heroIds: ["asta", "asta", "unknown", "luck"], teamIds: ["yuno", "yuno"] }, ids);
    expect(result).toEqual({ heroIds: ["asta", "luck"], teamIds: ["yuno"] });
  });
});
