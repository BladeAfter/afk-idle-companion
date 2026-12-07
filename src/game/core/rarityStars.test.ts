import { describe, expect, it } from "vitest";
import { rarityStars } from "./rarity";
describe("rarity stars", () => {
  it("maps base rarity to approved stars", () => {
    expect(["n","r","sr","ssr","ur","lr"].map((r) => rarityStars(r as never))).toEqual([0,0,1,2,3,4]);
  });
});
