import { describe, expect, it } from "vitest";
import { summonPool, summonRoller } from "./summonPool";
import { ALL_HEROES } from "@/game/heroes";
import { initialCloudSave, applyEconomyOps } from "@/lib/economy-policy";
import { SUMMON_COST } from "./economy";
import { currentRarity } from "./rarity";

describe("approved summon tiers", () => {
  it("allows only SSR UR LR in the Gems summon", () => {
    const pool = summonPool("heroic", {});
    expect(pool.length).toBeGreaterThan(0);
    expect(new Set(pool.map(hero => hero.rarity))).toEqual(new Set(["ssr", "ur", "lr"]));
    expect(pool.map(hero => hero.id)).toEqual(ALL_HEROES.filter(hero => ["ssr", "ur", "lr"].includes(hero.rarity)).map(hero => hero.id));
  });
  it("keeps N R SR in the Gold summon", () => {
    expect(new Set(summonPool("basic", {}).map(hero => hero.rarity))).toEqual(new Set(["n", "r", "sr"]));
  });
  it("preserves the baseline rarity on every draw while making the expanded roster reachable", () => {
    const ascensions: Record<string, number> = { "clover-6": 1, "clover-7": 2 };
    for (const mode of ["basic", "heroic"] as const) {
      const candidates = summonPool(mode, ascensions);
      const baseline = candidates.filter(hero => (hero.sourceId ?? Infinity) <= 125);
      const rarity = (hero: typeof ALL_HEROES[number]) =>
        mode === "basic" ? currentRarity(hero.rarity, ascensions[hero.id] ?? 0) : hero.rarity;
      const draw = summonRoller(mode, ascensions)!;
      const seen = new Set<string>();
      for (const [index, oldHero] of baseline.entries()) {
        for (let part = 0; part < 32; part++) {
          const hero = draw((index + (part + .5) / 32) / baseline.length);
          expect(rarity(hero)).toBe(rarity(oldHero));
          seen.add(hero.id);
        }
      }
      expect(seen).toEqual(new Set(candidates.map(hero => hero.id)));
    }
  });

  it("keeps a basic summon available when all original candidates have ascended", () => {
    const ascensions = Object.fromEntries(summonPool("basic", {}).filter(hero => (hero.sourceId ?? Infinity) <= 125).map(hero => [hero.id, 5]));
    const draw = summonRoller("basic", ascensions)!;
    const rarities = [.1, .5, .9].map(roll => draw(roll).rarity);
    expect(new Set(rarities)).toEqual(new Set(["n", "r", "sr"]));
  });

  it("uses the restricted pool on the server without changing the 10000 gem charge", () => {
    const start = { ...initialCloudSave(1000), diamonds: SUMMON_COST };
    const { result } = applyEconomyOps(start, [{ kind: "summon", mode: "heroic" }], "only-high-tiers", 1000, () => .999999);
    expect(result.ok).toBe(true);
    expect(result.balances.diamonds).toBe(0);
    if (!result.ok) return;
    expect(result.grants.map(grant => grant.heroId)).toEqual([summonPool("heroic", {}).at(-1)?.id]);
  });
});
