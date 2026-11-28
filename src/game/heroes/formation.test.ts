import { describe, expect, it } from "vitest";
import { emptyFormation, placeHero, removeHero, FRONT_SLOTS, BACK_SLOTS } from "./formation";
import { ALL_HEROES } from "./index";

describe("formation", () => {
  it("has 2 front and 3 back slots", () => {
    expect(FRONT_SLOTS.length).toBe(2);
    expect(BACK_SLOTS.length).toBe(3);
  });
  it("never keeps the same hero in two slots", () => {
    let f = placeHero(emptyFormation(), 0, "bc-asta");
    f = placeHero(f, 3, "bc-asta");
    expect(f.filter((x) => x === "bc-asta").length).toBe(1);
    expect(f[3]).toBe("bc-asta");
  });
  it("removes a hero", () => {
    expect(removeHero(placeHero(emptyFormation(), 1, "bc-yuno"), 1)[1]).toBeNull();
  });
  it("registers the six imported Black Clover heroes", () => {
    expect(ALL_HEROES.filter((h) => h.universe === "black-clover").length).toBe(6);
  });
});
