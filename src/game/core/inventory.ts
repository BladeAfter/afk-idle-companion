import type { GameState } from "./store";
import { heroById, type Rarity } from "@/game/heroes";
import { gearById } from "@/game/equipment/catalog";
import { rarityRank } from "./rarity";

export const INVENTORY_CATEGORIES = ["all", "resources", "consumables", "fragments", "special", "chests"] as const;
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];
export type InventoryItem = { id: string; kind: "resource" | "fragment" | "gear"; category: InventoryCategory; quantity: number; rarity: Rarity; sourceId: string };
export type InventorySnapshot = Pick<GameState, "energy" | "exp" | "shards" | "gearInv">;

/** Read-only projection: never creates balances, merges hero shards, or consumes items. Gold and diamonds stay out of the backpack. */
export function inventoryItems(state: InventorySnapshot): InventoryItem[] {
  const resources: InventoryItem[] = (["energy", "exp"] as const).map((key) => ({ id: key, kind: "resource", category: "resources", quantity: state[key], rarity: "n", sourceId: key }));
  const fragments: InventoryItem[] = Object.entries(state.shards).map(([id, quantity]) => ({ id: `fragment:${id}`, kind: "fragment", category: "fragments", quantity, rarity: heroById(id)?.rarity ?? "n", sourceId: id }));
  const gear: InventoryItem[] = Object.entries(state.gearInv).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({ id: `gear:${id}`, kind: "gear", category: "special", quantity, rarity: gearById(id)?.rarity ?? "n", sourceId: id }));
  return [...resources, ...fragments, ...gear];
}
export function organizeInventory(items: InventoryItem[], category: InventoryCategory, sort: "rarity" | "quantity") {
  return items.filter((item) => category === "all" || item.category === category).sort((a, b) => (sort === "rarity" ? rarityRank(b.rarity) - rarityRank(a.rarity) : b.quantity - a.quantity) || a.id.localeCompare(b.id));
}
