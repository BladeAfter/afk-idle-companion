import { describe, expect, it } from "vitest";
import { isHeroEvolved } from "./progression";

describe("evolved hero total", () => {
  it("does not count a level-one hero without ascension", () => {
    expect(isHeroEvolved(1, 0)).toBe(false);
  });

  it("counts a hero evolved by level or rarity", () => {
    expect(isHeroEvolved(2, 0)).toBe(true);
    expect(isHeroEvolved(1, 1)).toBe(true);
  });
});
