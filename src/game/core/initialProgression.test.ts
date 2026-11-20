import { describe, expect, it } from "vitest";
import { ALL_HEROES } from "@/game/heroes";
import { freshGame } from "./store";

describe("initial progression", () => {
  it("starts every new player account at level 1", () => {
    expect(freshGame().playerLevel).toBe(1);
  });

  it("starts every new player account at VIP 0", () => {
    expect(freshGame().vip).toBe(0);
  });

  it("starts every hero at level 1 without saved level bonuses", () => {
    const state = freshGame();
    expect(ALL_HEROES.every((hero) => hero.level === 1 && (state.heroLevels[hero.id] ?? 1) === 1)).toBe(true);
  });
});
