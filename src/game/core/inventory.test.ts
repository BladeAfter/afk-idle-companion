import { describe, expect, it } from "vitest";
import { inventoryItems, organizeInventory, type InventorySnapshot } from "./inventory";
const snapshot: InventorySnapshot = { gold: 12824797, diamonds: 351887, energy: 240, exp: 66684, shards: { "bc-luck": 20, frost: 10, unknown: 7 }, gearInv: { "sword-n-1": 2 } };
describe("read-only inventory", () => {
  it("preserves exact gold, diamonds, energy and hero EXP", () => {
    expect(inventoryItems(snapshot).filter(i => i.kind === "resource").map(i => [i.id, i.quantity])).toEqual([["gold",12824797],["diamonds",351887],["energy",240],["exp",66684]]);
  });
  it("keeps every fragment entry separate including Frost, Luck and unknown ids", () => {
    expect(inventoryItems(snapshot).filter(i => i.kind === "fragment").map(i => [i.sourceId,i.quantity])).toEqual([["bc-luck",20],["frost",10],["unknown",7]]);
  });
  it("does not invent consumables or chests", () => {
    expect(organizeInventory(inventoryItems(snapshot), "consumables", "rarity")).toEqual([]);
    expect(organizeInventory(inventoryItems(snapshot), "chests", "quantity")).toEqual([]);
  });
  it("preserves existing equipment quantities without changing any saved data", () => {
    const before = JSON.stringify(snapshot);
    expect(inventoryItems(snapshot).find(i => i.id === "gear:sword-n-1")?.quantity).toBe(2);
    organizeInventory(inventoryItems(snapshot), "all", "quantity");
    expect(JSON.stringify(snapshot)).toBe(before);
  });
  it("orders quantities descending", () => {
    expect(organizeInventory(inventoryItems(snapshot), "resources", "quantity").map(i => i.quantity)).toEqual([12824797,351887,66684,240]);
  });
});
