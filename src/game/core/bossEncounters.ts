import type { HeroDef } from "@/game/heroes/types";
import { REGULARS } from "./monsters";
import { EXCLUSIVE_BOSSES } from "./bossCatalog";
import { ELEMENT_ORDER } from "./elements";
import { TOWER_WORLDS } from "./scenes";
import { ENCOUNTER_MULTIPLIERS, ENCOUNTER_MULTIPLIERS_ACTIVE, encounterCategory, hasBoss } from "./bossRules";

const worldBossIds = ["forest-sovereign", "infernal-lord", "glacial-dragon", "abyss-devourer", "fallen-divinity", "dune-pharaoh", "ocean-leviathan", "obsidian-dragon", "astral-serpent"];
export const TOWER_EXCLUSIVE_BOSSES = worldBossIds.flatMap(id => {
  const boss = EXCLUSIVE_BOSSES.find(candidate => candidate.bossProfile?.id === id);
  return boss ? [boss] : [];
});
export function selectedBoss(index: number, mode: "campaign" | "tower") {
  const chapter = Math.floor((Math.max(1, index) - 1) / 10);
  if (mode === "tower") return TOWER_EXCLUSIVE_BOSSES[chapter % TOWER_EXCLUSIVE_BOSSES.length];
  const element = ELEMENT_ORDER[chapter % ELEMENT_ORDER.length];
  const pool = EXCLUSIVE_BOSSES.filter(boss => boss.element === element);
  return pool[Math.floor(chapter / ELEMENT_ORDER.length) % pool.length];
}
/** Scale belongs to the stage, never to player power; companions have a lower budget on boss encounters. */
export function progressionEnemyTeam(index: number, mode: "campaign" | "tower"): HeroDef[] {
  const stage = Math.max(1, Math.trunc(index));
  const category = encounterCategory(stage);
  const chapter = Math.floor((stage - 1) / 10);
  const element = ELEMENT_ORDER[chapter % ELEMENT_ORDER.length];
  const pool = REGULARS.filter(enemy => enemy.element === element);
  const boss = hasBoss(stage) ? selectedBoss(stage, mode) : undefined;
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
