import { describe, expect, it } from "vitest";
import { MONSTERS, BOSS_LIST, bossKind } from "./monsters";
import { enemyTeam } from "./enemies";
describe("monsters", () => {
  it("has 120 unique creatures with 30 bosses", () => {
    expect(MONSTERS).toHaveLength(120);
    expect(new Set(MONSTERS.map((m) => m.id)).size).toBe(120);
    expect(BOSS_LIST).toHaveLength(30);
  });
  it("stage 1-5 and 1-10 bring a boss, 1-4 does not", () => {
    expect(bossKind(5)).toBe("mini"); expect(bossKind(10)).toBe("chapter"); expect(bossKind(4)).toBeNull();
    const isBoss = (s: number) => enemyTeam(s).some((m) => BOSS_LIST.some((b) => b.id === m.id));
    expect(isBoss(5)).toBe(true); expect(isBoss(10)).toBe(true); expect(isBoss(4)).toBe(false);
    expect(enemyTeam(7)).toHaveLength(5);
  });
});
