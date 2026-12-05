import type { Rarity, HeroClass } from "@/game/heroes/types";
import type { ElementId } from "@/game/core/elements";
import { ELEMENT_ORDER } from "@/game/core/elements";

export type GearType = "sword" | "staff" | "armor" | "boots" | "amulet";
export const GEAR_TYPES: { id: GearType; name: string; stat: "attack" | "defense" | "speed" | "maxHp"; classes: HeroClass[] }[] = [
  { id: "sword", name: "Espada", stat: "attack", classes: ["Warrior", "Fighter", "Assassin"] },
  { id: "staff", name: "Cajado", stat: "attack", classes: ["Mage", "Support"] },
  { id: "armor", name: "Armadura", stat: "defense", classes: ["Tank", "Warrior", "Fighter"] },
  { id: "boots", name: "Botas", stat: "speed", classes: ["Assassin", "Fighter", "Mage", "Support", "Warrior", "Tank"] },
  { id: "amulet", name: "Amuleto", stat: "maxHp", classes: ["Support", "Mage", "Tank"] },
];
/** 40 per type → 200 total. */
const PER_RARITY: [Rarity, number][] = [["n", 8], ["r", 8], ["sr", 8], ["ssr", 7], ["ur", 5], ["lr", 4]];
const BASE: Record<GearType, number> = { sword: 120, staff: 130, armor: 90, boots: 6, amulet: 600 };
const RMULT: Record<Rarity, number> = { n: 1, r: 1.4, sr: 2, ssr: 3, ur: 4.5, lr: 6.5 };
const EL_PT: Record<ElementId, string> = { fire: "das Chamas", ice: "do Gelo Eterno", nature: "da Floresta", lightning: "do Trovão", light: "da Aurora", dark: "das Sombras" };
const PREFIX: Record<Rarity, string[]> = {
  n: ["Simples", "do Recruta"], r: ["Reforçado", "do Patrulheiro"], sr: ["Rúnico", "do Cavaleiro"],
  ssr: ["Ancestral", "do Campeão"], ur: ["Imperial", "do Arquimago"], lr: ["Divino", "do Deus Esquecido"],
};

export interface Gear { id: string; name: string; type: GearType; rarity: Rarity; element: ElementId; classes: HeroClass[]; stat: (typeof GEAR_TYPES)[number]["stat"]; value: number }

export const GEAR: Gear[] = GEAR_TYPES.flatMap((t) => {
  let n = 0;
  return PER_RARITY.flatMap(([rar, count]) =>
    Array.from({ length: count }, (_, i) => {
      const element = ELEMENT_ORDER[(n++ + GEAR_TYPES.indexOf(t)) % 6]!;
      const p = PREFIX[rar][i % 2]!;
      return {
        id: `${t.id}-${rar}-${i + 1}`,
        name: `${t.name} ${p} ${EL_PT[element]}${i >= 6 ? " II" : ""}`,
        type: t.id, rarity: rar, element, classes: t.classes, stat: t.stat,
        value: Math.round(BASE[t.id] * RMULT[rar] * (1 + i * 0.03)),
      };
    }),
  );
});

const art = import.meta.glob("/src/assets/equipment/*.webp", { eager: true, import: "default" }) as Record<string, string>;
export const gearArt = (g: Pick<Gear, "type" | "element">) => art[`/src/assets/equipment/${g.type}-${g.element}.webp`]!;

import type { EquipSlot } from "@/game/core/progression";
import type { HeroDef } from "@/game/heroes/types";
export const SLOT_OF: Record<GearType, EquipSlot> = { sword: "weapon", staff: "weapon", armor: "armor", boots: "boots", amulet: "accessory" };
export const gearById = (id: string) => GEAR.find((g) => g.id === id);
export type GearOn = Partial<Record<EquipSlot, string>>;
export const canEquip = (g: Gear, h: Pick<HeroDef, "class" | "gearClass">) => g.classes.includes(h.gearClass ?? h.class);
/** Flat stat bonus from equipped Arsenal items, applied after level/star/upgrade scaling. */
export function applyGear<T extends HeroDef>(h: T, on: GearOn = {}): T {
  const out = { ...h };
  for (const id of Object.values(on)) { const g = id && gearById(id); if (g) out[g.stat] = (out[g.stat] as number) + g.value; }
  return out;
}
/** Starter kit: the first N item of each type. */
export const STARTER_GEAR = GEAR_TYPES.map((t) => `${t.id}-n-1`);
