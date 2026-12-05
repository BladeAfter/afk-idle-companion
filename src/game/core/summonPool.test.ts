import { describe, expect, it } from "vitest";
import { summonPool } from "./summonPool";
import { ALL_HEROES } from "@/game/heroes";
import { initialCloudSave, applyEconomyOps } from "@/lib/economy-policy";
import { SUMMON_COST } from "./economy";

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
  it("uses the restricted pool on the server without changing the 10000 gem charge", () => {
    const start = { ...initialCloudSave(1000), diamonds: SUMMON_COST };
    const { result } = applyEconomyOps(start, [{ kind: "summon", mode: "heroic" }], "only-high-tiers", 1000, () => .99);
    expect(result.ok).toBe(true);
    expect(result.balances.diamonds).toBe(0);
    if (!result.ok) return;
    expect(result.grants.map(grant => grant.heroId)).toEqual([summonPool("heroic", {}).at(-1)?.id]);
  });
});