import { describe, it, expect } from "vitest";
import { battleLayout } from "./battleLayout";
import { slotPos } from "@/components/game/battle/arenaLayout";
describe("vertical battle layout", () => {
  it("uses vertical portrait battles across the game", () => {
    expect(battleLayout("")).toBe("portrait");
    expect(battleLayout("?battleLayout=portrait")).toBe("portrait");
    expect(battleLayout("?battleLayout=landscape")).toBe("portrait");
  });
  it("mirrors the same two front and three back slots inside a narrow viewport", () => {
    for (let i = 0; i < 5; i++) {
      const a = slotPos("ally", i, "portrait"),
        b = slotPos("enemy", i, "portrait");
      expect(a.x + b.x).toBe(100);
      expect(a.y).toBe(b.y);
      expect(a.x).toBe(i < 2 ? 37 : 20);
      expect(a.y).toBeGreaterThanOrEqual(55);
      expect(a.y).toBeLessThanOrEqual(91);
    }
  });
});
