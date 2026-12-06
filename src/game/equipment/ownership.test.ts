import { describe, expect, it } from "vitest";
import { acquiredEquipment, equipmentCount, EQUIPMENT_CAPACITY } from "./ownership";

describe("equipment ownership projection", () => {
  it("starts at zero acquired items with 200 inventory spaces", () => {
    expect(acquiredEquipment({})).toEqual([]);
    expect(equipmentCount({})).toBe(0);
    expect(EQUIPMENT_CAPACITY).toBe(200);
  });
  it("counts owned copies rather than all catalog definitions", () => {
    expect(equipmentCount({ "sword-n-1": 3, "staff-r-1": 2 })).toBe(5);
    expect(acquiredEquipment({ "sword-n-1": 3 }).map((gear) => gear.id)).toEqual(["sword-n-1"]);
  });
  it("does not erase existing inventories above the proposed capacity", () => {
    expect(equipmentCount({ "sword-n-1": 201 })).toBe(201);
  });
});