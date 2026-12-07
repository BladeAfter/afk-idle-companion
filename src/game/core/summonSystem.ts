import type { HeroDef, Rarity } from "@/game/heroes";
import { z } from "zod";

export const SUMMON_RARITIES = ["n", "r", "sr", "ssr", "ur", "lr"] as const;
export const GUARANTEE_RARITIES = ["sr", "ssr", "ur", "lr"] as const;
export type SummonModeId = "basic" | "heroic" | "friendship";
export type GuaranteeRarity = typeof GUARANTEE_RARITIES[number];
export type SummonPityCounters = Record<GuaranteeRarity, number>;
export type SummonPityState = Record<SummonModeId, SummonPityCounters>;

const oddsSchema = z.object({ n: z.number().min(0).max(100), r: z.number().min(0).max(100), sr: z.number().min(0).max(100), ssr: z.number().min(0).max(100), ur: z.number().min(0).max(100), lr: z.number().min(0).max(100) });
const modeSchema = z.object({
  odds: oddsSchema,
  pity: z.object({ sr: z.number().int().min(0).max(100000), ssr: z.number().int().min(0).max(100000), ur: z.number().int().min(0).max(100000), lr: z.number().int().min(0).max(100000) }),
  featuredHeroId: z.string().regex(/^[a-z0-9-]{1,64}$/).nullable(),
  featuredChance: z.number().min(0).max(100),
  featuredStartsAt: z.string().datetime().nullable(),
  featuredEndsAt: z.string().datetime().nullable(),
  heroWeights: z.record(z.string(), z.number().positive().max(1000000)),
  availableHeroIds: z.array(z.string().regex(/^[a-z0-9-]{1,64}$/)).max(500).nullable(),
});
export const summonConfigSchema = z.object({ active: z.boolean(), modes: z.object({ basic: modeSchema, heroic: modeSchema, friendship: modeSchema }) }).superRefine((config, context) => {
  for (const mode of SUMMON_MODES) {
    const total = SUMMON_RARITIES.reduce((sum, rarity) => sum + config.modes[mode].odds[rarity], 0);
    if (Math.abs(total - 100) > 1e-8) context.addIssue({ code: "custom", path: ["modes", mode, "odds"], message: "Odds must total exactly 100%" });
    const rule = config.modes[mode];
    if (rule.featuredStartsAt && rule.featuredEndsAt && Date.parse(rule.featuredStartsAt) >= Date.parse(rule.featuredEndsAt)) context.addIssue({ code: "custom", path: ["modes", mode, "featuredEndsAt"], message: "Banner end must be after its start" });
  }
});
export type SummonModeConfig = z.infer<typeof modeSchema>;
export type SummonConfig = z.infer<typeof summonConfigSchema>;
export const SUMMON_MODES = ["basic", "heroic", "friendship"] as const;

const odds = (n: number, r: number, sr: number, ssr: number, ur: number, lr: number) => ({ n, r, sr, ssr, ur, lr });
const mode = (values: number[], sr = 0, ssr = 0, ur = 0, lr = 0): SummonModeConfig => ({
  odds: odds(...values as [number, number, number, number, number, number]),
  pity: { sr, ssr, ur, lr }, featuredHeroId: null, featuredChance: 50, featuredStartsAt: null, featuredEndsAt: null, heroWeights: {}, availableHeroIds: null,
});
export const PROPOSED_SUMMON_CONFIG: SummonConfig = {
  active: false,
  modes: {
    basic: mode([65, 32, 3, 0, 0, 0], 50),
    heroic: { ...mode([10, 50, 30, 8.5, 1.3, 0.2], 10, 50, 200, 1000), featuredHeroId: "bc-yuno" },
    friendship: mode([75, 23, 2, 0, 0, 0], 100),
  },
};
export const emptySummonPity = (): SummonPityState => ({
  basic: { sr: 0, ssr: 0, ur: 0, lr: 0 }, heroic: { sr: 0, ssr: 0, ur: 0, lr: 0 }, friendship: { sr: 0, ssr: 0, ur: 0, lr: 0 },
});
export function normalizeSummonPity(value: unknown): SummonPityState {
  const empty = emptySummonPity();
  if (!value || typeof value !== "object" || Array.isArray(value)) return empty;
  const source = value as Record<string, unknown>;
  for (const mode of SUMMON_MODES) {
    const counters = source[mode];
    if (!counters || typeof counters !== "object" || Array.isArray(counters)) continue;
    for (const rarity of GUARANTEE_RARITIES) {
      const count = (counters as Record<string, unknown>)[rarity];
      if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) empty[mode][rarity] = Math.min(100000, count);
    }
  }
  return empty;
}
export const rarityRank = (rarity: Rarity) => SUMMON_RARITIES.indexOf(rarity);
const roll = (random: () => number) => Math.min(1 - Number.EPSILON, Math.max(0, random()));

export function validateSummonPools(config: SummonConfig, heroes: HeroDef[]): string[] {
  const errors: string[] = [];
  for (const mode of SUMMON_MODES) {
    const rule = config.modes[mode];
    const available = availableSummonHeroes(rule, heroes);
    for (const rarity of SUMMON_RARITIES) if (rule.odds[rarity] > 0 && !available.some(hero => hero.rarity === rarity)) errors.push(`${mode}:${rarity}:empty`);
    for (const rarity of GUARANTEE_RARITIES) if (rule.pity[rarity] > 0 && !available.some(hero => rarityRank(hero.rarity) >= rarityRank(rarity))) errors.push(`${mode}:${rarity}:pity-empty`);
    if (rule.featuredHeroId && !available.some(hero => hero.id === rule.featuredHeroId)) errors.push(`${mode}:featured-missing`);
  }
  return errors;
}
export function activeBannerRule(rule: SummonModeConfig, now = Date.now()): SummonModeConfig {
  const starts = rule.featuredStartsAt ? Date.parse(rule.featuredStartsAt) : -Infinity;
  const ends = rule.featuredEndsAt ? Date.parse(rule.featuredEndsAt) : Infinity;
  return now < starts || now >= ends ? { ...rule, featuredHeroId: null } : rule;
}
export function availableSummonHeroes(rule: SummonModeConfig, heroes: HeroDef[]) {
  return rule.availableHeroIds === null ? heroes : heroes.filter(hero => rule.availableHeroIds!.includes(hero.id));
}
function rarityFromOdds(rule: SummonModeConfig, random: () => number): Rarity {
  let value = roll(random) * 100;
  for (const rarity of SUMMON_RARITIES) { value -= rule.odds[rarity]; if (value < 0) return rarity; }
  return "lr";
}
function pickHero(pool: HeroDef[], rule: SummonModeConfig, rarity: Rarity, random: () => number): HeroDef {
  const candidates = pool.filter(hero => hero.rarity === rarity);
  if (!candidates.length) throw new Error(`Empty summon pool: ${rarity}`);
  const featured = rule.featuredHeroId && roll(random) * 100 < rule.featuredChance ? candidates.find(hero => hero.id === rule.featuredHeroId) : undefined;
  if (featured) return featured;
  const weighted = candidates.filter(hero => hero.id !== rule.featuredHeroId);
  const choices = weighted.length ? weighted : candidates;
  const total = choices.reduce((sum, hero) => sum + (rule.heroWeights[hero.id] ?? 1), 0);
  let value = roll(random) * total;
  for (const hero of choices) { value -= rule.heroWeights[hero.id] ?? 1; if (value < 0) return hero; }
  return choices.at(-1)!;
}
export interface SummonDraw { hero: HeroDef; rarity: Rarity; guarantee: GuaranteeRarity | null; pity: SummonPityCounters }
export function drawSummon(mode: SummonModeId, rule: SummonModeConfig, previous: SummonPityCounters, heroes: HeroDef[], random: () => number): SummonDraw {
  const pool = availableSummonHeroes(rule, heroes);
  const triggered = GUARANTEE_RARITIES.filter(rarity => rule.pity[rarity] > 0 && previous[rarity] + 1 >= rule.pity[rarity]);
  const guarantee = triggered.at(-1) ?? null;
  const rarity = guarantee ?? rarityFromOdds(rule, random);
  const hero = pickHero(pool, rule, rarity, random);
  const pity = { ...previous };
  for (const counter of GUARANTEE_RARITIES) pity[counter] = rarityRank(rarity) >= rarityRank(counter) ? 0 : pity[counter] + 1;
  return { hero, rarity, guarantee, pity };
}
export function drawSummonBatch(mode: SummonModeId, rule: SummonModeConfig, previous: SummonPityCounters, heroes: HeroDef[], count: number, random: () => number) {
  const draws: SummonDraw[] = [];
  let pity = { ...previous };
  for (let index = 0; index < count; index++) { const draw = drawSummon(mode, rule, pity, heroes, random); draws.push(draw); pity = draw.pity; }
  return { draws, pity };
}
export function individualHeroChance(rule: SummonModeConfig, hero: HeroDef, heroes: HeroDef[]) {
  const pool = availableSummonHeroes(rule, heroes);
  const same = pool.filter(item => item.rarity === hero.rarity);
  if (!same.some(item => item.id === hero.id)) return 0;
  const global = rule.odds[hero.rarity];
  if (hero.id === rule.featuredHeroId) return global * rule.featuredChance / 100;
  const featured = same.find(item => item.id === rule.featuredHeroId);
  const others = featured ? same.filter(item => item.id !== featured.id) : same;
  const total = others.reduce((sum, item) => sum + (rule.heroWeights[item.id] ?? 1), 0);
  return global * (featured ? 1 - rule.featuredChance / 100 : 1) * (rule.heroWeights[hero.id] ?? 1) / Math.max(1, total);
}
