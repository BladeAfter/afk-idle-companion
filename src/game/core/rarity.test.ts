import { describe, expect, it } from "vitest";
import { ascendCost, currentRarity } from "./rarity";
import { ALL_HEROES } from "@/game/heroes";

describe("rarity", () => {
  it("an EPIC hero ascends to LEGENDARY then MYTHIC and stops there", () => {
    expect(currentRarity("epic", 0)).toBe("epic");
    expect(currentRarity("epic", 1)).toBe("legendary");
    expect(currentRarity("epic", 2)).toBe("mythic");
    expect(currentRarity("epic", 5)).toBe("mythic");
  });
  it("mythic cannot ascend further", () => { expect(ascendCost("mythic")).toBeNull(); });
  it("heroes use all five rarities (not all SSR)", () => {
    expect(new Set(ALL_HEROES.map((h) => h.rarity)).size).toBe(5);
  });
});
