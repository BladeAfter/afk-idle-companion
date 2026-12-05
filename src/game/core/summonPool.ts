import { ALL_HEROES } from "@/game/heroes";
import type { SummonMode } from "./economy";
import { currentRarity } from "./rarity";

/** Gold preserves its current eligible tiers; Gems only draw base SSR/UR/LR. */
export function summonPool(mode: SummonMode, ascensions: Record<string, number>) {
  return ALL_HEROES.filter(hero => {
    if (mode === "heroic") return hero.rarity === "ssr" || hero.rarity === "ur" || hero.rarity === "lr";
    const rarity = currentRarity(hero.rarity, ascensions[hero.id] ?? 0);
    return rarity === "n" || rarity === "r" || rarity === "sr";
  });
}