import { describe, expect, it } from "vitest";
import type { HeroDef } from "@/game/heroes";
import { activeBannerRule, drawSummon, drawSummonBatch, emptySummonPity, individualHeroChance, PROPOSED_SUMMON_CONFIG, summonConfigSchema } from "./summonSystem";
import { simulateSummons } from "./summonSimulation";

const hero = (id: string, rarity: HeroDef["rarity"]): HeroDef => ({ id, rarity, name: id, universe: "test", class: "warrior", stars: 1, hp: 1, attack: 1, defense: 1, speed: 1, skill: "", ultimate: "", portraitAsset: "", description: "" } as unknown as HeroDef);
const pool = (["n", "r", "sr", "ssr", "ur", "lr"] as const).map(rarity => hero(`${rarity}-one`, rarity));
const sequence = (...values: number[]) => { let index = 0; return () => values[index++] ?? 0.5; };

describe("summon probabilities and independent pity", () => {
  it("uses the requested exact 100% tables", () => {
    expect(PROPOSED_SUMMON_CONFIG.modes.basic.odds).toEqual({ n: 65, r: 32, sr: 3, ssr: 0, ur: 0, lr: 0 });
    expect(PROPOSED_SUMMON_CONFIG.modes.heroic.odds).toEqual({ n: 10, r: 50, sr: 30, ssr: 8.5, ur: 1.3, lr: 0.2 });
    expect(PROPOSED_SUMMON_CONFIG.modes.friendship.odds).toEqual({ n: 75, r: 23, sr: 2, ssr: 0, ur: 0, lr: 0 });
    expect(summonConfigSchema.parse(PROPOSED_SUMMON_CONFIG)).toBeTruthy();
  });
  it("guarantees Basic SR on pull 50 and Friend SR on pull 100", () => {
    for (const [mode, threshold] of [["basic", 50], ["friendship", 100]] as const) {
      const pity = emptySummonPity()[mode]; pity.sr = threshold - 1;
      expect(drawSummon(mode, PROPOSED_SUMMON_CONFIG.modes[mode], pity, pool, sequence()).guarantee).toBe("sr");
    }
  });
  it("keeps higher-rarity counters when SR or SSR drops and resolves simultaneous guarantees to LR only", () => {
    const pity = emptySummonPity().heroic; pity.sr = 9; pity.ssr = 49; pity.ur = 199; pity.lr = 999;
    const result = drawSummon("heroic", PROPOSED_SUMMON_CONFIG.modes.heroic, pity, pool, sequence());
    expect(result.guarantee).toBe("lr"); expect(result.rarity).toBe("lr");
    expect(result.pity).toEqual({ sr: 0, ssr: 0, ur: 0, lr: 0 });
    const sr = drawSummon("heroic", PROPOSED_SUMMON_CONFIG.modes.heroic, { sr: 9, ssr: 20, ur: 100, lr: 500 }, pool, sequence());
    expect(sr.pity).toEqual({ sr: 0, ssr: 21, ur: 101, lr: 501 });
    const ssr = drawSummon("heroic", PROPOSED_SUMMON_CONFIG.modes.heroic, { sr: 2, ssr: 49, ur: 100, lr: 500 }, pool, sequence());
    expect(ssr.pity).toEqual({ sr: 0, ssr: 0, ur: 101, lr: 501 });
  });
  it("rolls every hero in a multi-summon and updates pity between them", () => {
    const result = drawSummonBatch("basic", PROPOSED_SUMMON_CONFIG.modes.basic, { sr: 48, ssr: 0, ur: 0, lr: 0 }, pool, 2, sequence(0.1, 0.1));
    expect(result.draws.map(draw => draw.guarantee)).toEqual([null, "sr"]);
    expect(result.draws).toHaveLength(2);
  });
  it("keeps UP inside its rarity at 50%, producing 0.1% direct LR chance", () => {
    const featured = hero("lr-one", "lr"); const rule = { ...PROPOSED_SUMMON_CONFIG.modes.heroic, featuredHeroId: featured.id, featuredChance: 50 };
    expect(individualHeroChance(rule, featured, pool)).toBeCloseTo(0.1, 10);
    expect(individualHeroChance(rule, hero("ur-one", "ur"), pool)).toBeCloseTo(1.3, 10);
  });
  it("expires UP without changing rarity odds and rejects reversed event periods", () => {
    const rule = { ...PROPOSED_SUMMON_CONFIG.modes.heroic, featuredStartsAt: "2026-01-01T00:00:00.000Z", featuredEndsAt: "2026-02-01T00:00:00.000Z" };
    expect(activeBannerRule(rule, Date.parse("2026-01-15T00:00:00.000Z")).featuredHeroId).toBe("bc-yuno");
    expect(activeBannerRule(rule, Date.parse("2026-02-02T00:00:00.000Z")).featuredHeroId).toBeNull();
    expect(activeBannerRule(rule, Date.parse("2026-02-02T00:00:00.000Z")).odds).toEqual(rule.odds);
    expect(() => summonConfigSchema.parse({ ...PROPOSED_SUMMON_CONFIG, modes: { ...PROPOSED_SUMMON_CONFIG.modes, heroic: { ...rule, featuredStartsAt: "2026-03-01T00:00:00.000Z" } } })).toThrow();
  });
  it("runs one million real rule evaluations per mode without impossible pools", () => {
    const results = simulateSummons(PROPOSED_SUMMON_CONFIG, [...pool, hero("bc-yuno", "lr")], 1_000_000);
    expect(results.map(result => result.draws)).toEqual([1_000_000, 1_000_000, 1_000_000]);
    expect(results.every(result => result.errors.length === 0)).toBe(true);
    expect(results[0]!.counts.sr).toBeGreaterThan(35_000);
    expect(results[0]!.counts.sr).toBeLessThan(45_000);
    expect(results[2]!.counts.sr).toBeGreaterThan(20_000);
    expect(results[2]!.counts.sr).toBeLessThan(25_000);
    expect(results[1]!.counts.lr).toBeGreaterThan(1_800);
    expect(results[1]!.counts.lr).toBeLessThan(2_600);
  }, 30000);
});
