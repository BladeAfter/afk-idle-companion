import { arenaHeroFromSave, arenaStrongestIds, type ArenaSaveData } from "./arenaHero";
import { makeUnit, simulate } from "./battle";
import type { CombatTuning } from "./classCatalog";
import { enemyTeam } from "./enemies";
import { GUILD_OPPONENTS } from "./guild";
import { BOSS_LIST } from "./monsters";
import { migrateRoster, rosterId } from "@/game/heroes/migrateRoster";
import { ownedHeroes } from "./heroOwnership";
import { progressionEnemyScale, progressionEnemyTeam } from "./bossEncounters";
import { DEFAULT_PVE_DIFFICULTY, type PveDifficultyConfig } from "./difficulty";

export const towerScale = (floor: number) => 0.7 * Math.pow(1.12, floor - 1);
export const GUILD_BOSS = BOSS_LIST.find((boss) => boss.id === "clover-boss-21")!;
export const GUILD_BOSS_HP = 20_000_000;
export type Encounter =
  | { mode: "campaign" | "tower"; index: number }
  | { mode: "skirmish"; opponentId: string }
  | { mode: "war"; opponentId: string; points: number }
  | { mode: "raid"; day: number; remainingHp?: number };

export function encounterEnemies(encounter: Encounter, difficulty: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY) {
  switch (encounter.mode) {
    case "campaign": return { enemies: progressionEnemyTeam(encounter.index, "campaign", difficulty), scale: progressionEnemyScale(encounter.index, "campaign", difficulty) };
    case "tower": return { enemies: progressionEnemyTeam(encounter.index, "tower", difficulty), scale: progressionEnemyScale(encounter.index, "tower", difficulty) };
    case "skirmish": {
      const rival = GUILD_OPPONENTS.find((item) => item.id === encounter.opponentId);
      if (!rival) throw new Error("Unknown opponent");
      return { enemies: enemyTeam(rival.seed), scale: rival.enemyScale };
    }
    case "war": return {
      enemies: enemyTeam(1 + battleSeed(encounter.opponentId, 0) % 100_000),
      scale: Math.min(2, Math.max(0.7, encounter.points / 1200)),
    };
    case "raid": return {
      enemies: [GUILD_BOSS, ...enemyTeam(encounter.day % 997).filter((hero) => !hero.boss).slice(0, 4)],
      scale: 1.8,
    };
  }
}

export function battleSeed(key: string, salt: number) {
  let seed = (2166136261 ^ salt) >>> 0;
  for (const char of key) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  return seed || 1;
}

export function runEncounter(
  save: ArenaSaveData & { formation?: unknown },
  encounter: Encounter,
  seed: number,
  tuning?: CombatTuning,
  difficulty: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY,
) {
  const formation = Array.isArray(save.formation) ? save.formation.slice(0, 5) : [];
  const normalized = migrateRoster(save);
  const owned = new Set(ownedHeroes(normalized).map((hero) => hero.id));
  // Preserve gaps in the formation. Filtering them would silently move heroes into the front line.
  const seen = new Set<string>();
  const buildTeam = (slots: unknown[]) => slots.flatMap((id, slot) => {
    if (typeof id !== "string") return [];
    const canonicalId = rosterId(id);
    if (!owned.has(canonicalId) || seen.has(canonicalId)) return [];
    seen.add(canonicalId);
    const hero = arenaHeroFromSave(canonicalId, normalized);
    return hero ? [makeUnit(hero, "ally", slot, 1, tuning)] : [];
  });
  const formed = buildTeam(formation);
  const allies = formed.length ? formed : buildTeam(arenaStrongestIds(normalized));
  const { enemies, scale } = encounterEnemies(encounter, difficulty);
  if (!allies.length || !enemies.length) throw new Error("Formação inválida");
  const opponents = enemies.map((hero, slot) => {
    const unit = makeUnit(hero, "enemy", slot, scale, tuning);
    if (encounter.mode === "raid" && hero.id === GUILD_BOSS.id) {
      const remainingHp = Math.max(0, Math.min(GUILD_BOSS_HP, encounter.remainingHp ?? GUILD_BOSS_HP));
      return { ...unit, maxHp: GUILD_BOSS_HP, hp: remainingHp };
    }
    return unit;
  });
  return simulate(allies, opponents, seed, 15, tuning);
}
