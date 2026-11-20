import { describe, expect, it } from "vitest";
import { makeUnit, teamUnitPower, unitPower } from "./battle";
import { enemyTeam } from "./enemies";
import { enemyScale } from "./economy";

describe("enemy power", () => {
  it("Campaign preview equals the in-battle total for the same stage", () => {
    for (const stage of [1, 3, 10]) {
      const heroes = enemyTeam(stage);
      const inBattle = heroes.map((h, i) => makeUnit(h, "enemy", i, enemyScale(stage))).reduce((s, u) => s + unitPower(u), 0);
      expect(teamUnitPower(heroes, enemyScale(stage))).toBe(inBattle);
    }
  });
});
