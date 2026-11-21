import { afterEach, describe, expect, it, vi } from "vitest";
import { actions, freshGame, getGame, replaceGame } from "./store";
import { BLACK_CLOVER_HEROES } from "@/game/heroes/blackClover";
import { applyProgress, baseSkills, emptyEquip } from "./progression";
import { STAR_ASCENSION_COSTS, STAR_STAT_MULTIPLIERS, STAR_TIERS, currentStars, starAscensionCost, starMultiplier, starSpeedMultiplier, starTier } from "./stars";

afterEach(() => vi.unstubAllGlobals());

describe("hero star ascension", () => {
  it("defines the ten requested classifications in order", () => {
    expect(STAR_TIERS.map((tier) => [tier.stars, tier.name])).toEqual([
      [1, "Comum"], [2, "Incomum"], [3, "Raro"], [4, "Épico"], [5, "Lendário"],
      [6, "Mítico"], [7, "Ascendido"], [8, "Celestial"], [9, "Divino"], [10, "Supremo"],
    ]);
    expect(starTier(10).name).toBe("Supremo");
  });

  it("uses the exact ATK, HP and DEF multipliers from 100% to 800%", () => {
    expect(STAR_STAT_MULTIPLIERS).toEqual([1, 1.2, 1.5, 2, 2.5, 3.2, 4, 5, 6.5, 8]);
    const hero = BLACK_CLOVER_HEROES[0]!;
    const one = applyProgress(hero, 1, emptyEquip(), baseSkills(), 1);
    const ten = applyProgress(hero, 1, emptyEquip(), baseSkills(), 10);
    expect(ten.maxHp).toBe(Math.round(hero.maxHp * 8));
    expect(ten.attack).toBe(Math.round(hero.attack * 8));
    expect(ten.defense).toBe(Math.round(hero.defense * 8));
    expect(one.attack).toBe(hero.attack);
  });

  it("limits speed to its own +18% progression at ten stars", () => {
    expect(starSpeedMultiplier(1)).toBe(1);
    expect(starSpeedMultiplier(10)).toBeCloseTo(1.18);
    expect(starSpeedMultiplier(99)).toBeCloseTo(1.18);
    expect(starMultiplier(99)).toBe(8);
  });

  it("uses every requested fragment and gold cost", () => {
    expect(STAR_ASCENSION_COSTS.map((cost) => [cost.from, cost.fragments, cost.gold])).toEqual([
      [1, 10, 1_000], [2, 20, 3_000], [3, 40, 8_000], [4, 60, 15_000], [5, 100, 30_000],
      [6, 150, 60_000], [7, 220, 100_000], [8, 350, 180_000], [9, 500, 300_000],
    ]);
    expect(starAscensionCost(10)).toBeNull();
  });

  it("atomically spends 10 fragments and 1,000 gold once for 1→2 stars", () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
    vi.stubGlobal("window", { __lovableEvents: undefined });
    const hero = BLACK_CLOVER_HEROES.find((item) => item.stars === 1)!;
    replaceGame({ ...freshGame(), gold: 1_000, shards: { [hero.id]: 10 } });
    expect(actions.ascendStars(hero.id)).toBe(true);
    expect(getGame().gold).toBe(0);
    expect(getGame().shards[hero.id]).toBe(0);
    expect(getGame().starAscend[hero.id]).toBe(1);
    expect(getGame().ascensionHistory).toHaveLength(1);
    expect(actions.ascendStars(hero.id)).toBe(false);
    expect(getGame().ascensionHistory).toHaveLength(1);
  });

  it("keeps stars separate from rarity and caps evolution at ten", () => {
    const hero = BLACK_CLOVER_HEROES.find((item) => item.rarity === "ssr")!;
    expect(currentStars(hero.stars, 20)).toBe(10);
    expect(hero.rarity).toBe("ssr");
    expect(currentStars(1, 0)).toBe(1);
  });
});
