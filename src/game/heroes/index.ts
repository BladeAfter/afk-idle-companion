import aliases from "./legacyAliases.json";
import imported from "./cloverCombat.json";
import type { HeroDef } from "./types";
export const ALL_HEROES = imported as HeroDef[];
export const heroById = (id: string) => ALL_HEROES.find(h => h.id === ((aliases as Record<string, string>)[id] ?? id));
export * from "./types";
