import { describe, expect, it } from "vitest";
import type { HeroDef } from "@/game/heroes";
import { activeBannerRule, drawSummon, drawSummonBatch, emptySummonPity, individualHeroChance, PROPOSED_SUMMON_CONFIG, summonConfigSchema } from "./summonSystem";
import { simulateSummons } from "./summonSimulation";
import { currentSummonHeroes } from "./summonConfig";
import { heroById } from "@/game/heroes";

const hero = (id: string, rarity: HeroDef["rarity"]): HeroDef => ({ id, rarity, name: id, universe: "test", class: "warrior", stars: 1, hp: 1, attack: 1, defense: 1, speed: 1, skill: "", ultimate: "", portraitAsset: "", description: "" } as unknown as HeroDef);
const pool = (["n", "r", "sr", "ssr", "ur", "lr"] as const).map(rarity => hero(`${rarity}-one`, rarity));
const sequence = (...values: number[]) => { let index = 0; return () => values[index++] ?? 0.5; };

describe("summon probabilities and independent pity", () => {
  it("uses the requested exact 100% tables", () => {
    expect(PROPOSED_SUMMON_CONFIG.modes.basic.odds).toEqual({ n: 65, r: 28, sr: 6.5, ssr: 0.5, ur: 0, lr: 0 });
    expect(PROPOSED_SUMMON_CONFIG.modes.heroic.odds).toEqual({ n: 35, r: 40, sr: 20, ssr: 4.85, ur: 0.14, lr: 0.01 });
    expect(PROPOSED_SUMMON_CONFIG.modes.friendship.odds).toEqual({ n: 75, r: 23, sr: 2, ssr: 0, ur: 0, lr: 0 });
    expect(summonConfigSchema.parse(PROPOSED_SUMMON_CONFIG)).toBeTruthy();
  });
  it("keeps Basic and Heroic fully independent while Friend guarantees SR on pull 100", () => {
    for (const mode of ["basic", "heroic"] as const) {
      const pity = { sr: 99, ssr: 999, ur: 999, lr: 999 };
      expect(drawSummon(mode, PROPOSED_SUMMON_CONFIG.modes[mode], pity, pool, sequence(0)).guarantee).toBeNull();
      expect(PROPOSED_SUMMON_CONFIG.modes[mode].pity).toEqual({ sr: 0, ssr: 0, ur: 0, lr: 0 });
    }
    const pity = emptySummonPity().friendship; pity.sr = 99;
    expect(drawSummon("friendship", PROPOSED_SUMMON_CONFIG.modes.friendship, pity, pool, sequence()).guarantee).toBe("sr");
  });
  it("keeps higher-rarity counters when SR or SSR drops and resolves simultaneous guarantees to LR only", () => {
    const rule = { ...PROPOSED_SUMMON_CONFIG.modes.heroic, pity: { sr: 10, ssr: 50, ur: 200, lr: 1000 } };
    const pity = emptySummonPity().heroic; pity.sr = 9; pity.ssr = 49; pity.ur = 199; pity.lr = 999;
    const result = drawSummon("heroic", rule, pity, pool, sequence());
    expect(result.guarantee).toBe("lr"); expect(result.rarity).toBe("lr");
    expect(result.pity).toEqual({ sr: 0, ssr: 0, ur: 0, lr: 0 });
    const sr = drawSummon("heroic", rule, { sr: 9, ssr: 20, ur: 100, lr: 500 }, pool, sequence());
    expect(sr.pity).toEqual({ sr: 0, ssr: 21, ur: 101, lr: 501 });
    const ssr = drawSummon("heroic", rule, { sr: 2, ssr: 49, ur: 100, lr: 500 }, pool, sequence());
    expect(ssr.pity).toEqual({ sr: 0, ssr: 0, ur: 101, lr: 501 });
  });
  it("rolls every hero in a multi-summon independently without an SR guarantee", () => {
    const result = drawSummonBatch("basic", PROPOSED_SUMMON_CONFIG.modes.basic, { sr: 48, ssr: 0, ur: 0, lr: 0 }, pool, 2, sequence(0.1, 0.1));
    expect(result.draws.map(draw => draw.guarantee)).toEqual([null, null]);
    expect(result.draws).toHaveLength(2);
  });
  it("keeps UP inside its rarity at 50%, producing 0.005% direct LR chance", () => {
    const featured = hero("lr-one", "lr"); const rule = { ...PROPOSED_SUMMON_CONFIG.modes.heroic, featuredHeroId: featured.id, featuredChance: 50 };
    expect(individualHeroChance(rule, featured, pool)).toBeCloseTo(0.005, 10);
    expect(individualHeroChance(rule, hero("ur-one", "ur"), pool)).toBeCloseTo(0.14, 10);
  });
  it("expires UP without changing rarity odds and rejects reversed event periods", () => {
    const rule = { ...PROPOSED_SUMMON_CONFIG.modes.heroic, featuredHeroId: "lr-one", featuredStartsAt: "2026-01-01T00:00:00.000Z", featuredEndsAt: "2026-02-01T00:00:00.000Z" };
    expect(activeBannerRule(rule, Date.parse("2026-01-15T00:00:00.000Z")).featuredHeroId).toBe("lr-one");
    expect(activeBannerRule(rule, Date.parse("2026-02-02T00:00:00.000Z")).featuredHeroId).toBeNull();
    expect(activeBannerRule(rule, Date.parse("2026-02-02T00:00:00.000Z")).odds).toEqual(rule.odds);
    expect(() => summonConfigSchema.parse({ ...PROPOSED_SUMMON_CONFIG, modes: { ...PROPOSED_SUMMON_CONFIG.modes, heroic: { ...rule, featuredStartsAt: "2026-03-01T00:00:00.000Z" } } })).toThrow();
  });
  it("runs one million real-catalog evaluations per mode with the approved twelve promotions", () => {
    const expected = { "clover-9": "lr", "clover-19": "ur", "clover-29": "ur", "clover-8": "ssr", "clover-18": "ssr", "clover-28": "ssr", "clover-39": "sr", "clover-49": "sr", "clover-59": "sr", "clover-69": "sr", "clover-79": "sr", "clover-89": "sr" } as const;
    for (const [id, rarity] of Object.entries(expected)) expect(heroById(id)?.rarity).toBe(rarity);
    const heroes = currentSummonHeroes();
    expect(heroes).toHaveLength(100);
    expect(heroes.every(hero => hero.universe !== "black-clover" && hero.universe !== "dragon-ball")).toBe(true);
    expect(Object.fromEntries(["n", "r", "sr", "ssr", "ur", "lr"].map(rarity => [rarity, heroes.filter(hero => hero.rarity === rarity).length]))).toEqual({ n: 20, r: 18, sr: 6, ssr: 33, ur: 22, lr: 1 });
    const results = simulateSummons(PROPOSED_SUMMON_CONFIG, heroes, 1_000_000);
    expect(results.map(result => result.draws)).toEqual([1_000_000, 1_000_000, 1_000_000]);
    expect(results.every(result => result.errors.length === 0)).toBe(true);
    expect(results[0]!.counts.sr).toBeGreaterThan(62_000);
    expect(results[0]!.counts.sr).toBeLessThan(68_000);
    expect(results[0]!.counts.ssr).toBeGreaterThan(4_500);
    expect(results[0]!.counts.ssr).toBeLessThan(5_500);
    expect(results[2]!.counts.sr).toBeGreaterThan(21_000);
    expect(results[2]!.counts.sr).toBeLessThan(25_000);
    expect(results[1]!.counts.lr).toBeGreaterThan(40);
    expect(results[1]!.counts.lr).toBeLessThan(180);
  }, 30000);
});
