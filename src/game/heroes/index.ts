import { BLACK_CLOVER_HEROES } from "./blackClover";
import type { HeroDef } from "./types";
/** Register new universes here (Naruto, Bleach, One Piece...). */
export const ALL_HEROES: HeroDef[] = [...BLACK_CLOVER_HEROES];
export const heroById = (id: string) => ALL_HEROES.find((h) => h.id === id);
export * from "./types";
