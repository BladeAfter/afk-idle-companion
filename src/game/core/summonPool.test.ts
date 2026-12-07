import { describe, expect, it } from "vitest";
import { isSummonEligibleHero, summonPool } from "./summonPool";
import { ALL_HEROES } from "@/game/heroes";
import { initialCloudSave, applyEconomyOps } from "@/lib/economy-policy";
import { SUMMON_COST } from "./economy";

describe("approved summon tiers", () => {
  it("allows all eligible rarities and classes in Heroic while excluding Black Clover and Dragon Ball Z", () => {
    const pool = summonPool("heroic", {});
    const expected = ALL_HEROES.filter(isSummonEligibleHero);
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.some(hero => hero.universe === "black-clover" || hero.universe === "dragon-ball")).toBe(false);
    expect(new Set(pool.map(hero => hero.rarity))).toEqual(new Set(expected.map(hero => hero.rarity)));
    expect(new Set(pool.map(hero => hero.class))).toEqual(new Set(expected.map(hero => hero.class)));
    expect(pool.map(hero => hero.id)).toEqual(expected.map(hero => hero.id));
  });
  it("keeps N R SR in Basic while excluding Black Clover and Dragon Ball Z", () => {
    const pool = summonPool("basic", {});
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.some(hero => hero.universe === "black-clover" || hero.universe === "dragon-ball")).toBe(false);
    expect(pool.every(hero => ["n", "r", "sr"].includes(hero.rarity))).toBe(true);
  });
  it("uses the updated heroic pool on the server without changing the 10000 gem charge", () => {
    const start = { ...initialCloudSave(1000), diamonds: SUMMON_COST };
    const { result } = applyEconomyOps(start, [{ kind: "summon", mode: "heroic" }], "only-high-tiers", 1000, () => .99);
    expect(result.ok).toBe(true);
    expect(result.balances.diamonds).toBe(0);
    if (!result.ok) return;
    expect(result.grants.map(grant => grant.heroId)).toEqual([summonPool("heroic", {}).at(-1)?.id]);
  });
});