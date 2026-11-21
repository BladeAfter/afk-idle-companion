import { BLACK_CLOVER_HEROES } from "./blackClover";
import { ORIGINAL_HEROES } from "./originalHeroes";
import type { HeroDef } from "./types";
/** Register new universes here; original heroes keep the existing collection untouched. */
export const ALL_HEROES: HeroDef[] = [...BLACK_CLOVER_HEROES, ...ORIGINAL_HEROES];
export const heroById = (id: string) => ALL_HEROES.find((h) => h.id === id);
export * from "./types";
