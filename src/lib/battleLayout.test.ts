import { describe, it, expect } from "vitest";
import { battleLayout } from "./battleLayout";
import { slotPos } from "@/components/game/battle/arenaLayout";
describe("opt-in vertical battle experiment", () => {
  it("retains horizontal battles unless explicitly requested", () => {
    expect(battleLayout("")).toBe("landscape");
    expect(battleLayout("?battleLayout=portrait")).toBe("portrait");
    expect(battleLayout("?battleLayout=invalid")).toBe("landscape");
  });
  it("mirrors the same two front and three back slots inside a narrow viewport", () => {
    for (let i = 0; i < 5; i++) {
      const a = slotPos("ally", i, "portrait"),
        b = slotPos("enemy", i, "portrait");
      expect(a.x + b.x).toBe(100);
      expect(a.y).toBe(b.y);
      expect(a.x).toBe(i < 2 ? 35 : 18);
      expect(a.y).toBe(slotPos("ally", i).y);
    }
  });
});
