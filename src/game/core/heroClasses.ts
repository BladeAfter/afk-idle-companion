import type { HeroClass, HeroDef } from "@/game/heroes/types";
import { officialClass, unitSpecialty, type CombatTuning } from "./classCatalog";

export type CombatClass = Exclude<HeroClass, "Fighter">;

export const combatClass = officialClass;

/** Healing and control specialize the official Support class. */
export function combatRole(hero: HeroDef, tuning?: CombatTuning): CombatClass {
  const role = officialClass(hero, tuning);
  if (role !== "Support") return role;
  const specialty = unitSpecialty(hero, tuning);
  if (specialty === "healing") return "Healer";
  if (specialty === "control") return "Controller";
  return role;
}

export interface ClassCombatRules {
  damage: number;
  damageReduction: number;
  specialDamage: number;
  tauntDuration?: number;
  shieldSkill?: number;
  shieldUltimate?: number;
  shieldCap?: number;
  cleaveSkill?: number;
  cleaveUltimate?: number;
  vulnerableHp?: number;
  vulnerableBonus?: number;
  areaSecondary?: number;
  healThreshold?: number;
  healRate?: number;
  healAttackRate?: number;
  healOverTimeRate?: number;
  healOverTimeAttackRate?: number;
  healOverTimeTurns?: number;
  ultimateHealThreshold?: number;
  ultimateHealRate?: number;
  ultimateHealAttackRate?: number;
  buffAttack?: number;
  buffDefense?: number;
  buffSpeed?: number;
  buffDuration?: number;
  energyPerBuff?: number;
  controlSkillDuration?: number;
  controlAttackReduction?: number;
  controlSlow?: number;
  controlUltimateDuration?: number;
  controlDiminishing?: number;
}

export const CLASS_COMBAT_RULES: Record<CombatClass, ClassCombatRules> = {
  Tank: { damage: 0.92, damageReduction: 0.18, specialDamage: 1, tauntDuration: 2, shieldSkill: 0.14, shieldUltimate: 0.1, shieldCap: 0.3 },
  Warrior: { damage: 1.06, damageReduction: 0.04, specialDamage: 1.08, cleaveSkill: 0.42, cleaveUltimate: 0.55 },
  Assassin: { damage: 1, damageReduction: 0, specialDamage: 1.22, vulnerableHp: 0.55, vulnerableBonus: 1.25 },
  Ranger: { damage: 1.02, damageReduction: 0, specialDamage: 1.06 },
  Mage: { damage: 0.96, damageReduction: 0, specialDamage: 1.04, areaSecondary: 0.48 },
  Healer: { damage: 0.9, damageReduction: 0.02, specialDamage: 0.95, healThreshold: 0.85, healRate: 0.12, healAttackRate: 0.3, healOverTimeRate: 0.035, healOverTimeAttackRate: 0.08, healOverTimeTurns: 2, ultimateHealThreshold: 0.92, ultimateHealRate: 0.1, ultimateHealAttackRate: 0.25 },
  Support: { damage: 0.95, damageReduction: 0.03, specialDamage: 1, buffAttack: 0.1, buffDefense: 0.1, buffSpeed: 0.1, buffDuration: 2, energyPerBuff: 1 },
  Controller: { damage: 0.94, damageReduction: 0.02, specialDamage: 1, controlSkillDuration: 2, controlAttackReduction: 0.2, controlSlow: 0.18, controlUltimateDuration: 1, controlDiminishing: 1 },
};

export type ClassSynergy = "tank-healer" | "tank-support" | "mage-controller" | "assassin-controller" | "warrior-support";

export const CLASS_SYNERGIES: { id: ClassSynergy; roles: [CombatClass, CombatClass]; multiplier: number; damageReduction?: number }[] = [
  { id: "tank-healer", roles: ["Tank", "Healer"], multiplier: 1.12 },
  { id: "tank-support", roles: ["Tank", "Support"], multiplier: 1.15, damageReduction: 0.04 },
  { id: "mage-controller", roles: ["Mage", "Controller"], multiplier: 1.15 },
  { id: "assassin-controller", roles: ["Assassin", "Controller"], multiplier: 1.15 },
  { id: "warrior-support", roles: ["Warrior", "Support"], multiplier: 1.05 },
];

export function hasClassSynergy(team: HeroDef[], synergy: ClassSynergy, tuning?: CombatTuning): boolean {
  const rule = CLASS_SYNERGIES.find((entry) => entry.id === synergy);
  if (!rule) return false;
  const classes = new Set(team.flatMap((hero) => [combatRole(hero, tuning), officialClass(hero, tuning)]));
  return classes.has(rule.roles[0]) && classes.has(rule.roles[1]);
}

export function classSynergyMultiplier(team: HeroDef[], synergy: ClassSynergy, tuning?: CombatTuning): number {
  const rule = CLASS_SYNERGIES.find((entry) => entry.id === synergy);
  return rule && hasClassSynergy(team, synergy, tuning) ? rule.multiplier : 1;
}

export function classSynergyDamageReduction(team: HeroDef[], synergy: ClassSynergy, tuning?: CombatTuning): number {
  const rule = CLASS_SYNERGIES.find((entry) => entry.id === synergy);
  return rule && hasClassSynergy(team, synergy, tuning) ? rule.damageReduction ?? 0 : 0;
}
