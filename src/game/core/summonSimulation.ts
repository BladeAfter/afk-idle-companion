import type { HeroDef, Rarity } from "@/game/heroes";
import { drawSummon, emptySummonPity, SUMMON_MODES, SUMMON_RARITIES, validateSummonPools, type SummonConfig, type SummonModeId } from "./summonSystem";

export interface SummonSimulation {
  mode: SummonModeId; draws: number; counts: Record<Rarity, number>; rates: Record<Rarity, number>;
  guarantees: Record<string, number>; featured: number; errors: string[];
}
function seeded(seed: number) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Deterministic statistical audit; never used to grant real heroes. */
export function simulateSummons(config: SummonConfig, heroes: HeroDef[], drawsPerMode = 1_000_000): SummonSimulation[] {
  return SUMMON_MODES.map((mode, modeIndex) => {
    const counts = Object.fromEntries(SUMMON_RARITIES.map(rarity => [rarity, 0])) as Record<Rarity, number>;
    const rates = { ...counts }; const guarantees: Record<string, number> = {};
    const errors = validateSummonPools(config, heroes).filter(error => error.startsWith(`${mode}:`));
    let featured = 0;
    if (errors.length) return { mode, draws: 0, counts, rates, guarantees, featured, errors };
    const pity = emptySummonPity(); let counters = pity[mode]; const random = seeded(8723 + modeIndex * 7919);
    const rule = config.modes[mode];
    for (let index = 0; index < drawsPerMode; index++) {
      const result = drawSummon(mode, rule, counters, heroes, random); counters = result.pity;
      counts[result.rarity] += 1;
      if (result.guarantee) guarantees[result.guarantee] = (guarantees[result.guarantee] ?? 0) + 1;
      if (rule.featuredHeroId && result.hero.id === rule.featuredHeroId) featured += 1;
    }
    for (const rarity of SUMMON_RARITIES) rates[rarity] = counts[rarity] / drawsPerMode * 100;
    return { mode, draws: drawsPerMode, counts, rates, guarantees, featured, errors };
  });
}
