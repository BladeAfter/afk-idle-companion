import { ALL_HEROES } from "@/game/heroes";
import { runEncounter } from "./battleEncounter";
import { unitPower } from "./battle";
import { activeDifficulty, type PveDifficultyConfig, type PveMode } from "./difficulty";

export interface PveSimulationProfile { id: string; level: number; stars: number; equipment: number; skills: number }
export interface PveSimulationRow {
  mode: PveMode; index: number; profile: string; level: number; stars: number; equipment: number;
  playerPower: number; enemyPower: number; win: boolean;
}
export const PVE_SIMULATION_PROFILES: PveSimulationProfile[] = [
  { id: "level_1", level: 1, stars: 0, equipment: 0, skills: 1 },
  { id: "level_50", level: 50, stars: 0, equipment: 0, skills: 1 },
  { id: "level_100", level: 100, stars: 0, equipment: 0, skills: 1 },
  { id: "level_200", level: 200, stars: 0, equipment: 0, skills: 1 },
  { id: "evolved_200", level: 200, stars: 5, equipment: 15, skills: 5 },
  { id: "maximum_200", level: 200, stars: 10, equipment: 30, skills: 10 },
];

/** Shared admin/test simulation with levels, stars, equipment and skill progression really applied. */
export function simulatePveProgression(config: PveDifficultyConfig, indexes: number[], profiles: PveSimulationProfile[] = PVE_SIMULATION_PROFILES): PveSimulationRow[] {
  const active = activeDifficulty(config);
  const heroes = ALL_HEROES.filter(hero => hero.universe === "clover-originals").slice(0, 5);
  const ids = heroes.map(hero => hero.id);
  const rows: PveSimulationRow[] = [];
  for (const mode of ["campaign", "tower"] as const) {
    for (const index of indexes) {
      for (const profile of profiles) {
        const save = {
          heroOwnership: "earned" as const,
          ownedHeroIds: ids,
          formation: ids,
          heroLevels: Object.fromEntries(ids.map(id => [id, profile.level])),
          starAscend: Object.fromEntries(heroes.map(hero => [hero.id, Math.max(0, profile.stars - hero.stars)])),
          equip: Object.fromEntries(ids.map(id => [id, { weapon: profile.equipment, armor: profile.equipment, accessory: profile.equipment, boots: profile.equipment }])),
          skills: Object.fromEntries(ids.map(id => [id, { skill: profile.skills, ultimate: profile.skills }])),
        };
        const result = runEncounter(save, { mode, index }, 1000 + index + profile.level + profile.stars, undefined, active);
        rows.push({
          mode, index, profile: profile.id, level: profile.level, stars: profile.stars, equipment: profile.equipment,
          win: result.win,
          playerPower: result.units.filter(unit => unit.side === "ally").reduce((sum, unit) => sum + unitPower(unit), 0),
          enemyPower: result.units.filter(unit => unit.side === "enemy").reduce((sum, unit) => sum + unitPower(unit), 0),
        });
      }
    }
  }
  return rows;
}
