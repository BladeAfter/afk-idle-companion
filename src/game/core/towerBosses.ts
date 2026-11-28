import type { HeroDef } from "@/game/heroes/types";
import { enemyTeam } from "@/game/core/enemies";
import { TOWER_WORLDS } from "@/game/core/scenes";

import { BOSS_LIST } from "./monsters";
export const TOWER_BOSSES: HeroDef[] = TOWER_WORLDS.map((_, i) => BOSS_LIST[i]!);

/** World index (0-based) that a floor belongs to; the environment changes every 10 floors. */
export const worldIndex = (floor: number) => Math.floor((Math.max(1, floor) - 1) / 10) % TOWER_WORLDS.length;
/** Every 10th floor brings that world's boss. */
export const isBossFloor = (floor: number) => Math.max(1, floor) % 10 === 0;
export const worldBoss = (floor: number) => TOWER_BOSSES[worldIndex(floor)]!;

/** Tower enemy team: the regular monsters of the floor, led by the world boss on boss floors. */
export function towerEnemyTeam(floor: number): HeroDef[] {
  const team = enemyTeam(1000 + floor);
  if (!isBossFloor(floor)) return team;
  const boss = worldBoss(floor);
  return [boss, ...team.filter((e) => e.id !== boss.id).slice(0, 4)];
}
