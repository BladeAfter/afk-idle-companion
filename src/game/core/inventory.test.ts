import { describe, expect, it } from "vitest";
import { inventoryItems, organizeInventory, type InventorySnapshot } from "./inventory";
const snapshot: InventorySnapshot = { energy: 240, exp: 66684, shards: { "bc-luck": 20, frost: 10, unknown: 7 }, gearInv: { "sword-n-1": 2 } };
describe("read-only inventory", () => {
  it("shows only energy and hero EXP as resources, never gold or diamonds", () => {
    const items = inventoryItems(snapshot);
    expect(items.filter(i => i.kind === "resource").map(i => [i.id, i.quantity])).toEqual([["energy",240],["exp",66684]]);
    expect(items.some(i => i.id === "gold" || i.id === "diamonds")).toBe(false);
  });
  it("keeps every fragment entry separate including Frost, Luck and unknown ids", () => {
    expect(inventoryItems(snapshot).filter(i => i.kind === "fragment").map(i => [i.sourceId,i.quantity])).toEqual([["bc-luck",20],["frost",10],["unknown",7]]);
  });
  it("does not invent consumables or chests", () => {
    expect(organizeInventory(inventoryItems(snapshot), "consumables", "rarity")).toEqual([]);
    expect(organizeInventory(inventoryItems(snapshot), "chests", "quantity")).toEqual([]);
  });
  it("projects purchased potions as consumables without crediting EXP", () => {
    const withPotions = { ...snapshot, potionInv: { basic:20, divine:5 } };
    const items = organizeInventory(inventoryItems(withPotions), "consumables", "rarity");
    expect(items.map(item => [item.sourceId,item.quantity])).toEqual([["divine",5],["basic",20]]);
    expect(withPotions.exp).toBe(66684);
  });
  it("preserves existing equipment quantities without changing any saved data", () => {
    const before = JSON.stringify(snapshot);
    expect(inventoryItems(snapshot).find(i => i.id === "gear:sword-n-1")?.quantity).toBe(2);
    organizeInventory(inventoryItems(snapshot), "all", "quantity");
    expect(JSON.stringify(snapshot)).toBe(before);
  });
  it("orders quantities descending", () => {
    expect(organizeInventory(inventoryItems(snapshot), "resources", "quantity").map(i => i.quantity)).toEqual([66684,240]);
  });
});
