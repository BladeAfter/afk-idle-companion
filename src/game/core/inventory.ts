import type { GameState } from "./store";
import { heroById, type Rarity } from "@/game/heroes";
import { gearById } from "@/game/equipment/catalog";
import { rarityRank } from "./rarity";
import { HERO_POTIONS, type PotionInventory } from "./heroPotions";

export const INVENTORY_CATEGORIES = ["all", "resources", "consumables", "fragments", "special", "chests"] as const;
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];
export type InventoryItem = { id: string; kind: "resource" | "fragment" | "gear" | "potion" | "material"; category: InventoryCategory; quantity: number; rarity: Rarity; sourceId: string };
export type InventorySnapshot = Pick<GameState, "energy" | "exp" | "shards" | "gearInv"> & { potionInv?: PotionInventory; materialInv?: Record<string, number> };

/** Read-only projection: never creates balances, merges hero shards, or consumes items. Gold and diamonds stay out of the backpack. */
export function inventoryItems(state: InventorySnapshot): InventoryItem[] {
  const resources: InventoryItem[] = (["energy", "exp"] as const).map((key) => ({ id: key, kind: "resource", category: "resources", quantity: state[key], rarity: "n", sourceId: key }));
  const fragments: InventoryItem[] = Object.entries(state.shards).map(([id, quantity]) => ({ id: `fragment:${id}`, kind: "fragment", category: "fragments", quantity, rarity: heroById(id)?.rarity ?? "n", sourceId: id }));
  const gear: InventoryItem[] = Object.entries(state.gearInv).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({ id: `gear:${id}`, kind: "gear", category: "special", quantity, rarity: gearById(id)?.rarity ?? "n", sourceId: id }));
  const potions: InventoryItem[] = HERO_POTIONS.filter(p => (state.potionInv?.[p.id] ?? 0) > 0).map(p => ({ id: `potion:${p.id}`, sourceId: p.id, kind: "potion", category: "consumables", quantity: state.potionInv?.[p.id] ?? 0, rarity: p.rarity }));
  const materials: InventoryItem[] = Object.entries(state.materialInv ?? {}).filter(([, q]) => q > 0).map(([id, quantity]) => ({ id: `material:${id}`, kind: "material", category: "special", quantity, rarity: id === "awakening_stone" ? "ur" : "ssr", sourceId: id }));
  return [...resources, ...potions, ...fragments, ...materials, ...gear];
}
export function organizeInventory(items: InventoryItem[], category: InventoryCategory, sort: "rarity" | "quantity") {
  return items.filter((item) => category === "all" || item.category === category).sort((a, b) => (sort === "rarity" ? rarityRank(b.rarity) - rarityRank(a.rarity) : b.quantity - a.quantity) || a.id.localeCompare(b.id));
}
