import { configuredEncounterCategory, DEFAULT_PVE_DIFFICULTY, stageNumber, type PveDifficultyConfig, type PveMode } from "./difficulty";

/** Encounter rules shared by preview and authoritative battle generation. */
export type EncounterCategory = "normal" | "elite" | "miniboss" | "boss" | "grand" | "mythic";
export type BossMechanic = "burn" | "freeze" | "summon" | "shield" | "corruption" | "transform" | "counter" | "poison" | "stun" | "silence" | "lifesteal";
export interface BossProfile { id: string; primary: BossMechanic; secondary: BossMechanic; cooldown: number; category: EncounterCategory }
/** Legacy reference coefficients retained for simulation comparisons. */
export const ENCOUNTER_MULTIPLIERS = {
  normal: { hp: 1, attack: 1, defense: 1 }, elite: { hp: 1.5, attack: 1.15, defense: 1.15 },
  miniboss: { hp: 3, attack: 1.3, defense: 1.25 }, boss: { hp: 6, attack: 1.5, defense: 1.4 },
  grand: { hp: 10, attack: 1.8, defense: 1.6 }, mythic: { hp: 15, attack: 2, defense: 1.8 },
} as const;
export const ENCOUNTER_MULTIPLIERS_ACTIVE = false;

export function encounterCategory(index: number, mode: PveMode = "campaign", config: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY): EncounterCategory {
  const n = stageNumber(index);
  if (config.active) return configuredEncounterCategory(n, mode, config);
  // Legacy campaign cadence remains untouched until the new configuration is activated.
  if (n % 100 === 0) return "mythic";
  if (n % 50 === 0) return "grand";
  if (n % 10 === 0) return "boss";
  if (n % 5 === 0) return "miniboss";
  return (n - 1) % 10 >= 5 ? "elite" : "normal";
}
export const hasBoss = (index: number, mode: PveMode = "campaign", config: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY) => !["normal", "elite"].includes(encounterCategory(index, mode, config));
export function bossPhase(hp: number, maxHp: number, category: EncounterCategory) {
  if (category !== "grand" && category !== "mythic") return 1;
  const ratio = hp / Math.max(1, maxHp);
  return ratio <= .3 ? 3 : ratio <= .7 ? 2 : 1;
}
