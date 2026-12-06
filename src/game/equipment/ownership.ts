import { GEAR } from "./catalog";

/** Counts acquired copies, not catalog definitions; never truncates legacy inventories. */
export const EQUIPMENT_CAPACITY = 200;
export function equipmentCount(inventory: Record<string, number>) {
  return Object.values(inventory).reduce((total, count) => total + (Number.isSafeInteger(count) && count > 0 ? count : 0), 0);
}
export function acquiredEquipment(inventory: Record<string, number>) {
  return GEAR.filter((gear) => (inventory[gear.id] ?? 0) > 0);
}