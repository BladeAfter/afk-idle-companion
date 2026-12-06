import { applyGear, canEquip, GEAR, gearById, SLOT_OF, type Gear, type GearOn } from "@/game/equipment/catalog";
import { power, type HeroClass, type HeroDef } from "@/game/heroes/types";
import { applyProgress, baseSkills, emptyEquip, type Equip, type EquipSlot } from "./progression";
import { rarityRank } from "./rarity";

/** Total equipment slots shown in the hero orbit (4 active + 2 locked). */
export const TOTAL_EQUIPMENT_SLOTS = 6;
const ACTIVE_SLOTS: readonly EquipSlot[] = ["weapon", "armor", "boots", "accessory"];

export interface EquipmentBonusSummary {
  power: number;
  attack: number;
  maxHp: number;
  defense: number;
  speed: number;
  equippedCount: number;
  totalSlots: number;
  activeSetBonus: string | null;
}

export interface RecommendedSlotChange {
  slot: EquipSlot;
  current: Gear | null;
  recommended: Gear;
}

export interface BestEquipmentPlan {
  changes: RecommendedSlotChange[];
  before: EquipmentBonusSummary;
  after: EquipmentBonusSummary;
}

const CLASS_STAT_WEIGHTS: Record<HeroClass, Record<"attack" | "defense" | "speed" | "maxHp", number>> = {
  Warrior: { attack: 2.3, defense: 1.7, maxHp: 0.14, speed: 2.8 },
  Fighter: { attack: 2.4, defense: 1.5, maxHp: 0.13, speed: 3.1 },
  Tank: { attack: 1.2, defense: 2.8, maxHp: 0.24, speed: 2.0 },
  Mage: { attack: 2.7, defense: 1.2, maxHp: 0.11, speed: 3.3 },
  Assassin: { attack: 2.6, defense: 1.0, maxHp: 0.1, speed: 4.2 },
  Ranger: { attack: 2.5, defense: 1.1, maxHp: 0.11, speed: 3.8 },
  Support: { attack: 1.5, defense: 1.8, maxHp: 0.2, speed: 3.6 },
  Healer: { attack: 1.6, defense: 1.7, maxHp: 0.22, speed: 3.5 },
  Controller: { attack: 1.8, defense: 1.5, maxHp: 0.15, speed: 4.0 },
};

/** Computes only the real stat and power bonuses contributed by equipped items and forge levels. */
export function summarizeHeroEquipment(
  base: HeroDef,
  level: number,
  stars: number,
  equip: Equip = emptyEquip(),
  gearOn: GearOn = {},
): EquipmentBonusSummary {
  const bare = applyProgress(base, level, emptyEquip(), baseSkills(), stars);
  const equipped = applyGear(applyProgress(base, level, equip, baseSkills(), stars), gearOn);
  const equippedCount = ACTIVE_SLOTS.filter((slot) => {
    const id = gearOn[slot];
    return typeof id === "string" && Boolean(gearById(id));
  }).length;

  return {
    power: Math.max(0, power(equipped) - power(bare)),
    attack: Math.max(0, equipped.attack - bare.attack),
    maxHp: Math.max(0, equipped.maxHp - bare.maxHp),
    defense: Math.max(0, equipped.defense - bare.defense),
    speed: Math.max(0, equipped.speed - bare.speed),
    equippedCount,
    totalSlots: TOTAL_EQUIPMENT_SLOTS,
    activeSetBonus: null,
  };
}

export function scoreGearForHero(gear: Gear, hero: Pick<HeroDef, "class">): number {
  const weights = CLASS_STAT_WEIGHTS[hero.class] ?? CLASS_STAT_WEIGHTS.Warrior;
  return gear.value * weights[gear.stat] + rarityRank(gear.rarity) * 0.01;
}

/**
 * Finds strictly better free items in inventory for each active slot without ever
 * removing equipment worn by other heroes.
 */
export function recommendBestEquipment(
  base: HeroDef,
  level: number,
  stars: number,
  equip: Equip,
  gearInv: Record<string, number>,
  allGearOn: Record<string, GearOn>,
): BestEquipmentPlan {
  const currentOn = allGearOn[base.id] ?? {};
  const usedElsewhere = (gearId: string) =>
    Object.entries(allGearOn).filter(([heroId, on]) => heroId !== base.id && Object.values(on).includes(gearId)).length;

  const nextOn: GearOn = { ...currentOn };
  const changes: RecommendedSlotChange[] = [];

  for (const slot of ACTIVE_SLOTS) {
    const wornId = currentOn[slot];
    const worn = wornId ? gearById(wornId) ?? null : null;
    const candidates = GEAR.filter(
      (item) => SLOT_OF[item.type] === slot && canEquip(item, base) && (gearInv[item.id] ?? 0) - usedElsewhere(item.id) > 0,
    );
    if (!candidates.length) continue;
    candidates.sort((a, b) => scoreGearForHero(b, base) - scoreGearForHero(a, base) || b.value - a.value || a.id.localeCompare(b.id));
    const best = candidates[0];
    if (!best) continue;
    const wornScore = worn ? scoreGearForHero(worn, base) : -1;
    const bestScore = scoreGearForHero(best, base);
    if (best.id !== worn?.id && bestScore > wornScore) {
      changes.push({ slot, current: worn, recommended: best });
      nextOn[slot] = best.id;
    }
  }

  return {
    changes,
    before: summarizeHeroEquipment(base, level, stars, equip, currentOn),
    after: summarizeHeroEquipment(base, level, stars, equip, nextOn),
  };
}