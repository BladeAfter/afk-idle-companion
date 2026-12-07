import { ALL_HEROES, heroById, power, type HeroDef } from "@/game/heroes";
import { applyGear, type GearOn } from "@/game/equipment/catalog";
import { applyProgress, baseSkills, emptyEquip, type Equip, type SkillLv } from "./progression";
import { effectiveHeroLevel, emptyResonance, normalizeResonance, type ResonanceState } from "./resonance";
import { currentStars } from "./stars";
import { MAX_HERO_LEVEL } from "./economy";
import { normalizeArenaTeam } from "./arena";
import { migrateRoster, rosterId } from "@/game/heroes/migrateRoster";
import { ownedHeroes, type HeroOwnership } from "./heroOwnership";

const registeredIds = new Set(ALL_HEROES.map((hero) => hero.id));

export interface ArenaSaveData extends HeroOwnership {
  heroLevels?: Record<string, number>;
  equip?: Record<string, Equip>;
  skills?: Record<string, SkillLv>;
  starAscend?: Record<string, number>;
  gearOn?: Record<string, GearOn>;
  resonance?: ResonanceState;
  profileHeroId?: string;
}

const integer = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback;

/** Rebuilds authoritative combat stats from the save and the registered base hero, never from client-supplied stats. */
export function arenaHeroFromSave(id: string, save: ArenaSaveData): HeroDef | null {
  const base = heroById(id);
  if (!base) return null;
  const heroLevels = save.heroLevels ?? {};
  const resonance = normalizeResonance(save.resonance ?? emptyResonance(), registeredIds);
  const level = integer(effectiveHeroLevel(base.id, resonance, heroLevels), 1, 1, MAX_HERO_LEVEL);
  const stars = currentStars(base.stars, integer(save.starAscend?.[base.id], 0, 0, 10));
  const equipment = save.equip?.[base.id] ?? emptyEquip();
  const cleanEquip = {
    weapon: integer(equipment.weapon, 0, 0, 30),
    armor: integer(equipment.armor, 0, 0, 30),
    accessory: integer(equipment.accessory, 0, 0, 30),
    boots: integer(equipment.boots, 0, 0, 30),
  };
  const skills = save.skills?.[base.id] ?? baseSkills();
  const cleanSkills = {
    skill: integer(skills.skill, 1, 1, 10),
    ultimate: integer(skills.ultimate, 1, 1, 10),
  };
  return applyGear(applyProgress(base, level, cleanEquip, cleanSkills, stars), save.gearOn?.[base.id] ?? {});
}

export function arenaTeamFromSave(ids: string[], save: ArenaSaveData): HeroDef[] {
  const normalized = migrateRoster(save);
  const owned = new Set(ownedHeroes(normalized).map((hero) => hero.id));
  return normalizeArenaTeam(ids.map(rosterId), owned).map((id) => arenaHeroFromSave(id, normalized)).filter((hero): hero is HeroDef => !!hero);
}

export function arenaStrongestIds(save: ArenaSaveData): string[] {
  const normalized = migrateRoster(save);
  return ownedHeroes(normalized)
    .map((hero) => ({ id: hero.id, power: power(arenaHeroFromSave(hero.id, normalized) ?? hero) }))
    .sort((a, b) => b.power - a.power)
    .slice(0, 5)
    .map((hero) => hero.id);
}

export const arenaTeamPower = (team: HeroDef[]) => team.reduce((total, hero) => total + power(hero), 0);
