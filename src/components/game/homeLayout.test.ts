import { describe, expect, it } from "vitest";
import { PORTRAIT_SPOTS } from "./homeLayout";
describe("bottom Wallet shortcut", () => {
  it("replaces only the second entry and keeps all five original rectangles", () => {
    const menu = PORTRAIT_SPOTS.filter((s) => s.y >= 85);
    expect(menu.map((s) => s.id)).toEqual([
      "nav-battle",
      "nav-wallet",
      "nav-home",
      "quests",
      "nav-bag",
    ]);
    expect(menu.map(({ x, y, w, h }) => [x, y, w, h])).toEqual([
      [4, 88, 19, 11],
      [23, 88, 18, 11],
      [41, 85, 18, 14],
      [59, 88, 18, 11],
      [77, 88, 19, 11],
    ]);
    expect(PORTRAIT_SPOTS.some((s) => s.id === "nav-heroes" && s.y < 85)).toBe(true);
    expect(menu[1]!.h).toBeLessThan(menu[2]!.h);
  });
});
