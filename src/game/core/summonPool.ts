import { ALL_HEROES, type HeroDef } from "@/game/heroes";
import type { SummonMode } from "./economy";
import { currentRarity } from "./rarity";

export const SUMMON_EXCLUDED_UNIVERSES: ReadonlySet<string> = new Set([
  "black-clover",
  "dragon-ball",
]);

export function isSummonEligibleHero(hero: Pick<HeroDef, "universe">): boolean {
  return !SUMMON_EXCLUDED_UNIVERSES.has(hero.universe);
}

/** Basic, Heroic and Friendship never draw Black Clover or Dragon Ball Z; Heroic draws all eligible rarities/classes. */
export function summonPool(mode: SummonMode, ascensions: Record<string, number>) {
  return ALL_HEROES.filter(hero => {
    if (!isSummonEligibleHero(hero)) return false;
    if (mode === "heroic") return true;
    const rarity = currentRarity(hero.rarity, ascensions[hero.id] ?? 0);
    return rarity === "n" || rarity === "r" || rarity === "sr";
  });
}