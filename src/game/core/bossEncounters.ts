import type { HeroDef, Rarity } from "@/game/heroes/types";
import { REGULARS } from "./monsters";
import { EXCLUSIVE_BOSSES } from "./bossCatalog";
import { ELEMENT_ORDER } from "./elements";
import { ENCOUNTER_MULTIPLIERS, ENCOUNTER_MULTIPLIERS_ACTIVE, encounterCategory, hasBoss } from "./bossRules";
import { activeDifficulty, DEFAULT_PVE_DIFFICULTY, encounterPowerBudget, enemyRarity, stageNumber, type EnemyCombatTraits, type PveDifficultyConfig, type PveMode } from "./difficulty";
import { combatRole, type CombatClass } from "./heroClasses";
import { teamUnitPower } from "./battle";

const worldBossIds = ["forest-sovereign", "infernal-lord", "glacial-dragon", "abyss-devourer", "fallen-divinity", "dune-pharaoh", "ocean-leviathan", "obsidian-dragon", "astral-serpent"];
export const TOWER_EXCLUSIVE_BOSSES = worldBossIds.flatMap(id => {
  const boss = EXCLUSIVE_BOSSES.find(candidate => candidate.bossProfile?.id === id);
  return boss ? [boss] : [];
});
const rarityRank: Record<Rarity, number> = { n: 0, r: 1, sr: 2, ssr: 3, ur: 4, lr: 5 };
const hash = (value: string) => {
  let out = 2166136261;
  for (const char of value) out = Math.imul(out ^ char.charCodeAt(0), 16777619);
  return out >>> 0;
};

export function selectedBoss(index: number, mode: PveMode, config: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY) {
  const stage = stageNumber(index);
  const chapterLength = config.active && mode === "tower" ? 5 : 10;
  const chapter = Math.floor((stage - 1) / chapterLength);
  if (mode === "tower") return TOWER_EXCLUSIVE_BOSSES[chapter % TOWER_EXCLUSIVE_BOSSES.length];
  const element = ELEMENT_ORDER[chapter % ELEMENT_ORDER.length];
  const pool = EXCLUSIVE_BOSSES.filter(boss => boss.element === element);
  return pool[Math.floor(chapter / ELEMENT_ORDER.length) % pool.length];
}

function legacyTeam(index: number, mode: PveMode): HeroDef[] {
  const stage = stageNumber(index);
  const category = encounterCategory(stage, mode);
  const chapter = Math.floor((stage - 1) / 10);
  const element = ELEMENT_ORDER[chapter % ELEMENT_ORDER.length];
  const pool = REGULARS.filter(enemy => enemy.element === element);
  const boss = hasBoss(stage, mode) ? selectedBoss(stage, mode) : undefined;
  const units: HeroDef[] = [];
  const factors = ENCOUNTER_MULTIPLIERS_ACTIVE ? ENCOUNTER_MULTIPLIERS[category] : ENCOUNTER_MULTIPLIERS.normal;
  if (boss?.bossProfile) units.push({ ...boss, level: stage, maxHp: Math.round(boss.maxHp * factors.hp), attack: Math.round(boss.attack * factors.attack), defense: Math.round(boss.defense * factors.defense), bossProfile: { ...boss.bossProfile, category } });
  const companions = boss && ENCOUNTER_MULTIPLIERS_ACTIVE ? .55 : 1;
  const regularFactors = boss ? ENCOUNTER_MULTIPLIERS.normal : factors;
  for (let i = 0; i < pool.length && units.length < 5; i++) {
    const enemy = pool[(stage * 7 + i) % pool.length];
    if (!enemy) continue;
    units.push({ ...enemy, level: stage, elite: category === "elite", maxHp: Math.round(enemy.maxHp * regularFactors.hp * companions), attack: Math.round(enemy.attack * regularFactors.attack * companions), defense: Math.round(enemy.defense * regularFactors.defense * companions) });
  }
  return units;
}

function requiredRoles(stage: number, mode: PveMode): CombatClass[] {
  const roles: CombatClass[] = stage < 11 ? [] : stage < 31 ? ["Tank", "Assassin"] : stage < 61 ? ["Tank", "Mage", "Support"] : ["Tank", "Healer", "Mage"];
  if (mode === "tower" && stage % 13 === 0) roles.push("Tank");
  if (mode === "tower" && stage % 17 === 0) roles.push("Healer");
  return roles;
}

function strategicRegulars(stage: number, mode: PveMode, element: string): HeroDef[] {
  const primary = REGULARS.filter(enemy => enemy.element === element);
  const fallback = REGULARS.filter(enemy => enemy.element !== element);
  const order = (pool: HeroDef[], salt: number) => [...pool].sort((a, b) => hash(`${mode}:${stage}:${salt}:${a.id}`) - hash(`${mode}:${stage}:${salt}:${b.id}`));
  const primaryOrdered = order(primary, mode === "tower" ? 7919 : 0);
  const fallbackOrdered = order(fallback, mode === "tower" ? 7919 : 0);
  const chosen: HeroDef[] = [];
  for (const role of requiredRoles(stage, mode)) {
    const candidate = [...primaryOrdered, ...fallbackOrdered].find(enemy => combatRole(enemy) === role && !chosen.includes(enemy));
    if (candidate) chosen.push(candidate);
  }
  for (const enemy of [...primaryOrdered, ...fallbackOrdered]) {
    if (chosen.length >= (hasBoss(stage, mode, activeDifficulty()) ? 4 : 5)) break;
    if (!chosen.includes(enemy)) chosen.push(enemy);
  }
  return chosen.slice(0, 4);
}

function traitsFor(stage: number, mode: PveMode, slot: number, boss: boolean): EnemyCombatTraits | undefined {
  const traits: EnemyCombatTraits = {};
  if (stage >= 31) traits.skillEfficiency = Math.min(.25, (stage - 30) / 2000);
  if (stage >= 61) {
    traits.critChance = Math.min(.12, (stage - 60) / 2500);
    traits.critDamage = Math.min(.25, (stage - 60) / 2000);
    traits.accuracy = Math.min(.1, (stage - 60) / 3000);
    traits.evasion = Math.min(.08, (stage - 60) / 4000);
    traits.resistance = Math.min(.2, (stage - 60) / 2500);
  }
  if (stage >= 101) traits.equipmentTier = Math.min(12, 1 + Math.floor((stage - 101) / 100));
  if (stage >= 201 && (stage + slot) % 7 === 0) traits.physicalResistance = .25;
  if (stage >= 201 && (stage + slot) % 11 === 0) traits.magicResistance = .25;
  if (mode === "tower") {
    if (stage % 7 === 0) traits.physicalResistance = Math.max(traits.physicalResistance ?? 0, .35);
    if (stage % 11 === 0) traits.magicResistance = Math.max(traits.magicResistance ?? 0, .35);
    if (stage % 19 === 0) traits.openingShield = .15;
    if (stage % 23 === 0 && slot === 0) traits.counter = true;
    if (stage % 29 === 0 && slot === 0) traits.healingReduction = .3;
  }
  if (boss && stage >= 100) {
    traits.physicalResistance = Math.max(traits.physicalResistance ?? 0, .15);
    traits.magicResistance = Math.max(traits.magicResistance ?? 0, .15);
  }
  return Object.keys(traits).length ? traits : undefined;
}

function progressedEnemy(source: HeroDef, stage: number, mode: PveMode, slot: number, category: ReturnType<typeof encounterCategory>, boss = false): HeroDef {
  const stageRarity = enemyRarity(stage);
  const rarity = boss && rarityRank[stageRarity] < rarityRank.ssr ? "ssr" : stageRarity;
  const equipmentTier = stage >= 101 ? Math.min(12, 1 + Math.floor((stage - 101) / 100)) : 0;
  const gear = 1 + equipmentTier * .025;
  const bossStats = boss ? { hp: 1.35, attack: 1.15, defense: 1.15 } : category === "elite" ? { hp: 1.1, attack: 1.05, defense: 1.05 } : { hp: 1, attack: 1, defense: 1 };
  const enemyTraits = traitsFor(stage, mode, slot, boss);
  return {
    ...source,
    level: stage,
    rarity,
    elite: !boss && category === "elite",
    maxHp: Math.round(source.maxHp * gear * bossStats.hp),
    attack: Math.round(source.attack * gear * bossStats.attack),
    defense: Math.round(source.defense * gear * bossStats.defense),
    speed: Math.round(source.speed * (1 + Math.min(.3, equipmentTier * .015))),
    ...(source.bossProfile ? { bossProfile: { ...source.bossProfile, category } } : {}),
    enemyTraits: enemyTraits ?? {},
  };
}

/** Fixed procedural formation: identical stage + mode + server configuration always yields identical enemies. */
export function progressionEnemyTeam(index: number, mode: PveMode, config: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY): HeroDef[] {
  const stage = stageNumber(index);
  if (!config.active) return legacyTeam(stage, mode);
  const category = encounterCategory(stage, mode, config);
  const chapterLength = mode === "tower" ? 5 : 10;
  const chapter = Math.floor((stage - 1) / chapterLength);
  const element = ELEMENT_ORDER[(chapter + (mode === "tower" ? 2 : 0)) % ELEMENT_ORDER.length]!;
  const boss = hasBoss(stage, mode, config) ? selectedBoss(stage, mode, config) : undefined;
  const regulars = strategicRegulars(stage, mode, element);
  const team = boss ? [boss, ...regulars] : [...regulars, ...strategicRegulars(stage + 1, mode, element)];
  const unique = team.filter((enemy, position) => enemy && team.indexOf(enemy) === position).slice(0, 5);
  for (const enemy of REGULARS) {
    if (unique.length >= 5) break;
    if (!unique.includes(enemy)) unique.push(enemy);
  }
  return unique.map((enemy, slot) => progressedEnemy(enemy, stage, mode, slot, category, enemy === boss));
}

/** Calibrates the requested initial team power to the actual combat stats; boss power applies once to the formation. */
export function progressionEnemyScale(index: number, mode: PveMode, config: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY): number {
  if (!config.active) return mode === "campaign" ? .55 * Math.pow(1.1, stageNumber(index) - 1) : .7 * Math.pow(1.12, stageNumber(index) - 1);
  const team = progressionEnemyTeam(index, mode, config);
  const referencePower = Math.max(1, teamUnitPower(team, 1));
  return encounterPowerBudget(index, mode, config) / referencePower;
}
