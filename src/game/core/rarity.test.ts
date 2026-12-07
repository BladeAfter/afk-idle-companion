import { describe, expect, it } from "vitest";
import { ALL_HEROES } from "@/game/heroes";
import { RARITIES, RARITY, ascendCost, currentRarity, currentStars } from "./rarity";

describe("gacha rarities", () => {
  it("uses exactly the six ordered tiers N, R, SR, SSR, UR and LR", () => {
    expect(RARITIES).toEqual(["n", "r", "sr", "ssr", "ur", "lr"]);
    expect(RARITIES.map((r) => RARITY[r].label)).toEqual(["N", "R", "SR", "SSR", "UR", "LR"]);
  });

  it("evolves one tier at a time and stops at LR", () => {
    expect(RARITIES.map((_, step) => currentRarity("n", step))).toEqual(["n", "r", "sr", "ssr", "ur", "lr"]);
    expect(currentRarity("n", 20)).toBe("lr");
    expect(ascendCost("lr")).toBeNull();
  });

  it("preserves the four existing shard costs", () => {
    expect([ascendCost("n"), ascendCost("r"), ascendCost("sr"), ascendCost("ssr")]).toEqual([20, 40, 60, 100]);
  });

  it("loads a real, unique portrait for every one of the 127 heroes", () => {
    expect(ALL_HEROES).toHaveLength(127);
    expect(ALL_HEROES.every((h) => h.portraitAsset.length > 0)).toBe(true);
    expect(new Set(ALL_HEROES.map((h) => h.portraitAsset)).size).toBe(127);
    expect(new Set(ALL_HEROES.map((h) => h.id)).size).toBe(127);
  });

  it("uses all six base rarities and preserves the existing exclusive LR heroes", () => {
    expect(new Set(ALL_HEROES.map((h) => h.rarity))).toEqual(new Set(RARITIES));
    expect(ALL_HEROES.filter((h) => ["bc-asta", "bc-yuno", "db-gogeta"].includes(h.id)).map((h) => [h.id, h.rarity])).toEqual([["bc-asta", "lr"], ["bc-yuno", "lr"], ["db-gogeta", "lr"]]);
  });

  it("keeps evolution stars separate from rarity and caps them at ten", () => {
    expect(currentStars(1, 0)).toBe(1);
    expect(currentStars(1, 2)).toBe(3);
    expect(currentStars(4, 20)).toBe(10);
    expect(ALL_HEROES.every((h) => h.stars >= 1 && h.stars <= 6)).toBe(true);
    expect(ALL_HEROES.filter((h) => h.rarity === "lr").every((h) => h.stars >= 1 && h.stars <= 10)).toBe(true);
  });
});
