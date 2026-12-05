import aliases from "./legacyAliases.json";
import imported from "./cloverCombat.json";
import type { HeroDef } from "./types";
import { classifyCatalogUnit } from "@/game/core/classCatalog";
export const ALL_HEROES = (imported as HeroDef[]).map(classifyCatalogUnit);
export const heroById = (id: string) => ALL_HEROES.find(h => h.id === ((aliases as Record<string, string>)[id] ?? id));
export * from "./types";
