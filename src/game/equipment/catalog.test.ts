import { describe, it, expect } from "vitest";
import { GEAR } from "./catalog";
describe("catálogo de equipamentos", () => {
  it("tem 200 itens únicos", () => { expect(GEAR.length).toBe(200); expect(new Set(GEAR.map((g) => g.id)).size).toBe(200); });
  it("cobre 5 tipos, 6 raridades e 6 elementos", () => {
    expect(new Set(GEAR.map((g) => g.type)).size).toBe(5);
    expect(new Set(GEAR.map((g) => g.rarity)).size).toBe(6);
    expect(new Set(GEAR.map((g) => g.element)).size).toBe(6);
  });
});
