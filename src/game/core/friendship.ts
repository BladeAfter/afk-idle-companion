import { ALL_HEROES, type HeroDef, type Rarity } from "@/game/heroes";
import { isSummonEligibleHero } from "./summonPool";

export const FRIEND_LIMIT = 30;
export const DAILY_HEARTS_LIMIT = 300;
export const FRIEND_GIFT = 10;
export const FRIEND_PULL_COST = 100;
export const FRIEND_ODDS: readonly { rarity: Rarity; chance: number }[] = [
  { rarity: "n", chance: 55 }, { rarity: "r", chance: 30 },
  { rarity: "sr", chance: 12 }, { rarity: "ssr", chance: 3 },
];
export function friendshipCost(count: 1 | 10 | 100) { return count * FRIEND_PULL_COST; }
export function friendshipPick(random: () => number): HeroDef {
  const eligible = ALL_HEROES.filter(isSummonEligibleHero);
  const activeOdds = FRIEND_ODDS.filter((entry) => eligible.some((hero) => hero.rarity === entry.rarity));
  const total = activeOdds.reduce((sum, entry) => sum + entry.chance, 0);
  let roll = random() * total;
  let rarity: Rarity = activeOdds.at(-1)?.rarity ?? "n";
  for (const entry of activeOdds) {
    if (roll < entry.chance) { rarity = entry.rarity; break; }
    roll -= entry.chance;
  }
  const pool = eligible.filter(hero => hero.rarity === rarity);
  const hero = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  if (!hero) throw new Error("Empty friendship pool");
  return hero;
}