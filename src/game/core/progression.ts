import type { HeroDef } from "@/game/heroes/types";
import { levelScale } from "./economy";
import { starMultiplier, starSpeedMultiplier } from "./stars";

export type EquipSlot = "weapon" | "armor" | "accessory" | "boots";
export const EQUIP_SLOTS: { id: EquipSlot; name: string; stat: string }[] = [
  { id: "weapon", name: "Arma", stat: "ATK +5%/nível" },
  { id: "armor", name: "Armadura", stat: "DEF +5%/nível" },
  { id: "accessory", name: "Amuleto", stat: "HP +5%/nível" },
  { id: "boots", name: "Botas", stat: "SPD +2/nível" },
];
export const MAX_EQUIP_LEVEL = 30;
export const MAX_SKILL_LEVEL = 10;
export const equipCost = (lvl: number) => Math.round(5000 * Math.pow(1.25, lvl)); // gold for next level
export const skillCost = (lvl: number) => Math.round(800 * Math.pow(1.5, lvl - 1)); // hero EXP for next level

export type Equip = Record<EquipSlot, number>;
export type SkillLv = { skill: number; ultimate: number };
export const emptyEquip = (): Equip => ({ weapon: 0, armor: 0, accessory: 0, boots: 0 });
export const baseSkills = (): SkillLv => ({ skill: 1, ultimate: 1 });

/** Damage multipliers used by the battle engine. */
export const skillMult = (lvl: number) => 1.5 + 0.1 * (lvl - 1);
export const ultMult = (lvl: number) => 2.4 + 0.2 * (lvl - 1);

/** A hero counts as evolved after gaining a level or ascending in rarity. */
export const isHeroEvolved = (level: number, ascensions: number) => level > 1 || ascensions > 0;

export function applyProgress(h: HeroDef, level: number, equip: Equip = emptyEquip(), skills: SkillLv = baseSkills(), stars = h.stars): HeroDef {
  const s = levelScale(level);
  const star = starMultiplier(stars);
  return {
    ...h, level, stars,
    maxHp: Math.round(h.maxHp * s * star * (1 + 0.05 * equip.accessory)),
    attack: Math.round(h.attack * s * star * (1 + 0.05 * equip.weapon)),
    defense: Math.round(h.defense * s * star * (1 + 0.05 * equip.armor)),
    speed: Math.round(h.speed * starSpeedMultiplier(stars)) + 2 * equip.boots,
    skillLevels: skills,
  };
}
