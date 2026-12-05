import { ALL_HEROES } from "@/game/heroes";

export interface HeroOwnership {
  heroOwnership?: unknown;
  ownedHeroIds?: unknown;
  heroLevels?: unknown;
  shards?: unknown;
}

/** Old accounts retain their collection; new accounts earn heroes through existing grants. */
export function ownedHeroes(state: HeroOwnership) {
  if (state.heroOwnership !== "earned") return ALL_HEROES;
  const ids = new Set(Array.isArray(state.ownedHeroIds) ? state.ownedHeroIds.filter((id): id is string => typeof id === "string") : []);
  for (const source of [state.heroLevels, state.shards]) {
    if (!source || typeof source !== "object" || Array.isArray(source)) continue;
    for (const [id, amount] of Object.entries(source)) {
      if (typeof amount === "number" && amount > 0) ids.add(id);
    }
  }
  return ALL_HEROES.filter((hero) => ids.has(hero.id));
}