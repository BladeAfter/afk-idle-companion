import type { HeroDef, Rarity } from "@/game/heroes/types";
import type { EncounterCategory } from "./bossRules";
import { CLASS_SYNERGIES, combatRole, hasClassSynergy } from "./heroClasses";

export type PveMode = "campaign" | "tower";
export type DifficultyIndicator = "easy" | "normal" | "challenging" | "hard" | "extreme";

export interface DifficultyBand {
  /** Inclusive first stage/floor. The first band starts at 1 but its first increase happens at 2. */
  from: number;
  to: number | null;
  growth: number;
}

export interface DifficultyModeConfig {
  initialPower: number;
  bands: DifficultyBand[];
  bossEvery: number;
  superEvery: number;
  supremeEvery: number;
}

export interface PveDifficultyConfig {
  version: 1;
  /** False keeps the legacy live game intact while administrators simulate the new rules. */
  active: boolean;
  campaign: DifficultyModeConfig;
  tower: DifficultyModeConfig;
  bossMultipliers: Record<"boss" | "grand" | "mythic", number>;
}

export interface EnemyCombatTraits {
  equipmentTier?: number;
  speedBonus?: number;
  critChance?: number;
  critDamage?: number;
  accuracy?: number;
  evasion?: number;
  resistance?: number;
  skillEfficiency?: number;
  physicalResistance?: number;
  magicResistance?: number;
  openingShield?: number;
  counter?: boolean;
  healingReduction?: number;
}

const campaignBands: DifficultyBand[] = [
  { from: 1, to: 100, growth: 1.03 },
  { from: 101, to: 300, growth: 1.018 },
  { from: 301, to: 600, growth: 1.01 },
  { from: 601, to: 1000, growth: 1.006 },
  { from: 1001, to: null, growth: 1.003 },
];
const towerBands: DifficultyBand[] = [
  { from: 1, to: 100, growth: 1.04 },
  { from: 101, to: 300, growth: 1.022 },
  { from: 301, to: 600, growth: 1.012 },
  { from: 601, to: 1000, growth: 1.007 },
  { from: 1001, to: null, growth: 1.004 },
];

/** Approved reference values, inactive until the required real-stat simulations pass. */
export const DEFAULT_PVE_DIFFICULTY: PveDifficultyConfig = {
  version: 1,
  active: false,
  campaign: { initialPower: 1000, bands: campaignBands, bossEvery: 10, superEvery: 50, supremeEvery: 100 },
  tower: { initialPower: 1500, bands: towerBands, bossEvery: 5, superEvery: 25, supremeEvery: 100 },
  bossMultipliers: { boss: 1.35, grand: 1.65, mythic: 2 },
};

/** Simulation-only corrected curve derived from real level-1 to level-200 team power. Never activates itself. */
export const PROPOSED_PVE_DIFFICULTY: PveDifficultyConfig = {
  ...DEFAULT_PVE_DIFFICULTY,
  campaign: {
    initialPower: 18000,
    bands: [
      { from: 1, to: 100, growth: 1.01 }, { from: 101, to: 300, growth: 1.005 },
      { from: 301, to: 600, growth: 1.0025 }, { from: 601, to: 1000, growth: 1.001 },
      { from: 1001, to: null, growth: 1.0005 },
    ],
    bossEvery: 10, superEvery: 50, supremeEvery: 100,
  },
  tower: {
    initialPower: 25000,
    bands: [
      { from: 1, to: 100, growth: 1.012 }, { from: 101, to: 300, growth: 1.007 },
      { from: 301, to: 600, growth: 1.003 }, { from: 601, to: 1000, growth: 1.0015 },
      { from: 1001, to: null, growth: 1.0007 },
    ],
    bossEvery: 5, superEvery: 25, supremeEvery: 100,
  },
};

export const activeDifficulty = (config: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY): PveDifficultyConfig => ({ ...config, active: true });
export const stageNumber = (index: number) => Math.max(1, Math.trunc(Number.isFinite(index) ? index : 1));

export function configuredEncounterCategory(index: number, mode: PveMode, config: PveDifficultyConfig): EncounterCategory {
  const n = stageNumber(index);
  const rules = config[mode];
  if (rules.supremeEvery > 0 && n % rules.supremeEvery === 0) return "mythic";
  if (rules.superEvery > 0 && n % rules.superEvery === 0) return "grand";
  if (rules.bossEvery > 0 && n % rules.bossEvery === 0) return "boss";
  return (n - 1) % 10 >= 5 ? "elite" : "normal";
}

/** Continuous segmented exponential growth: every band starts at the preceding band's result. */
export function difficultyGrowth(index: number, mode: DifficultyModeConfig): number {
  const n = stageNumber(index);
  let multiplier = 1;
  for (const band of [...mode.bands].sort((a, b) => a.from - b.from)) {
    const firstIncrease = Math.max(2, band.from);
    const end = Math.min(n, band.to ?? n);
    if (end < firstIncrease) continue;
    multiplier *= Math.pow(band.growth, end - firstIncrease + 1);
  }
  return multiplier;
}

export function encounterPowerBudget(index: number, mode: PveMode, config: PveDifficultyConfig): number {
  const category = configuredEncounterCategory(index, mode, config);
  const bossMultiplier = category === "boss" || category === "grand" || category === "mythic" ? config.bossMultipliers[category] : 1;
  return config[mode].initialPower * difficultyGrowth(index, config[mode]) * bossMultiplier;
}

export function enemyRarity(index: number): Rarity {
  const n = stageNumber(index);
  if (n <= 10) return n <= 5 ? "n" : "r";
  if (n <= 30) return "r";
  if (n <= 60) return "sr";
  if (n <= 100) return "ssr";
  if (n <= 350) return "ur";
  return "lr";
}

export function enemyMechanics(enemies: HeroDef[]): string[] {
  const mechanics = new Set<string>();
  for (const enemy of enemies) {
    const traits = enemy.enemyTraits;
    if (traits?.physicalResistance) mechanics.add("physicalResistance");
    if (traits?.magicResistance) mechanics.add("magicResistance");
    if (traits?.openingShield) mechanics.add("openingShield");
    if (traits?.counter) mechanics.add("counter");
    if (traits?.healingReduction) mechanics.add("healingReduction");
    if (traits?.equipmentTier) mechanics.add("equipment");
    if (enemy.bossProfile) {
      mechanics.add(enemy.bossProfile.primary);
      mechanics.add(enemy.bossProfile.secondary);
      if (enemy.bossProfile.category === "grand" || enemy.bossProfile.category === "mythic") mechanics.add("phases");
    }
  }
  return [...mechanics];
}

/** Composition contributes to the warning, while power remains a separate real battle measurement. */
export function assessDifficulty(enemies: HeroDef[], enemyPower: number, playerPower: number): DifficultyIndicator {
  if (playerPower <= 0) return "extreme";
  const mechanics = Math.min(0.18, enemyMechanics(enemies).length * 0.025);
  const synergies = CLASS_SYNERGIES.filter(synergy => hasClassSynergy(enemies, synergy.id)).length;
  const roles = new Set(enemies.map(enemy => combatRole(enemy)));
  const composition = Math.min(0.12, synergies * 0.04 + Math.max(0, roles.size - 3) * 0.02);
  const ratio = enemyPower * (1 + mechanics + composition) / playerPower;
  if (ratio <= 0.65) return "easy";
  if (ratio <= 1) return "normal";
  if (ratio <= 1.5) return "challenging";
  if (ratio <= 2.25) return "hard";
  return "extreme";
}
