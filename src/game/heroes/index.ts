import aliases from "./legacyAliases.json";
import imported from "./cloverCombat.json";
import type { HeroDef } from "./types";
import { classifyCatalogUnit } from "@/game/core/classCatalog";
import { resolveHeroImages } from "./avatarPortraits";

export const ALL_HEROES: HeroDef[] = (imported as Omit<HeroDef, "full_body_image" | "portrait_image">[]).map((raw) => {
  const hero = classifyCatalogUnit(raw as HeroDef);
  const { full_body_image, portrait_image } = resolveHeroImages(hero);
  return { ...hero, full_body_image, portrait_image };
});
export const heroById = (id: string) => ALL_HEROES.find(h => h.id === ((aliases as Record<string, string>)[id] ?? id));
export * from "./types";
export { avatarPortraitUrl, preloadAvatarPortrait, resolveHeroImages } from "./avatarPortraits";
