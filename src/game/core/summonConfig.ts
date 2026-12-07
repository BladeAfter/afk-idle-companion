import { ALL_HEROES, type HeroDef, type Rarity } from "@/game/heroes";
import { FRIEND_ODDS } from "./friendship";
import { isSummonEligibleHero, summonPool } from "./summonPool";
import { PROPOSED_SUMMON_CONFIG, SUMMON_RARITIES, type SummonConfig, type SummonModeConfig, type SummonModeId } from "./summonSystem";

const noPity = { sr: 0, ssr: 0, ur: 0, lr: 0 };
const uniform = (heroes: HeroDef[]): SummonModeConfig => ({
  odds: Object.fromEntries(SUMMON_RARITIES.map(rarity => [rarity, heroes.length ? heroes.filter(hero => hero.rarity === rarity).length / heroes.length * 100 : 0])) as Record<Rarity, number>,
  pity: { ...noPity }, featuredHeroId: null, featuredChance: 50, featuredStartsAt: null, featuredEndsAt: null, heroWeights: {}, availableHeroIds: null,
});
export function currentSummonHeroes() { return ALL_HEROES.filter(isSummonEligibleHero); }
/** Exact legacy distribution while the requested configuration remains inactive. */
export function legacySummonConfig(): SummonConfig {
  const friendPool = currentSummonHeroes();
  const activeFriend = FRIEND_ODDS.filter(entry => friendPool.some(hero => hero.rarity === entry.rarity));
  const total = activeFriend.reduce((sum, entry) => sum + entry.chance, 0);
  const friendOdds = Object.fromEntries(SUMMON_RARITIES.map(rarity => [rarity, (activeFriend.find(entry => entry.rarity === rarity)?.chance ?? 0) / total * 100])) as Record<Rarity, number>;
  return { active: true, modes: {
    basic: uniform(summonPool("basic", {})),
    heroic: uniform(summonPool("heroic", {})),
    friendship: { ...uniform(friendPool), odds: friendOdds },
  } };
}
export function actualSummonConfig(stored: SummonConfig = PROPOSED_SUMMON_CONFIG) { return stored.active ? stored : legacySummonConfig(); }
export function summonRule(config: SummonConfig, mode: SummonModeId) { return config.modes[mode]; }
