import type { HeroDef } from "@/game/heroes/types";
import catalog from "./cloverMonsters.json";
export interface Monster extends HeroDef { boss: boolean }
export const MONSTERS = catalog as Monster[];
export const REGULARS = MONSTERS.filter(m => !m.boss);
export const BOSS_LIST = MONSTERS.filter(m => m.boss);
export const MONSTERS_PER_ELEMENT = 20;
export const BOSSES_PER_ELEMENT = 5;
export const bossKind = (stage: number): "mini" | "chapter" | null => stage % 10 === 0 ? "chapter" : stage % 5 === 0 ? "mini" : null;
