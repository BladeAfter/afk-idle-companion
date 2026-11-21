import { describe, expect, it } from "vitest";
import { calculateDamage, makeUnit, simulate, summarizeBattle } from "./battle";
import { ALL_HEROES } from "@/game/heroes";

describe("attribute-based battle damage", () => {
  it("raises damage when the attacker's ATK rises", () => {
    const low = calculateDamage({ atk: 500 }, { def: 200 }, 1, 1);
    const high = calculateDamage({ atk: 900 }, { def: 200 }, 1, 1);
    expect(low).toBe(400);
    expect(high).toBe(800);
  });

  it("reduces damage when the target's DEF rises", () => {
    expect(calculateDamage({ atk: 900 }, { def: 400 }, 1, 1)).toBeLessThan(calculateDamage({ atk: 900 }, { def: 100 }, 1, 1));
  });

  it("applies the real skill multiplier instead of team power", () => {
    expect(calculateDamage({ atk: 900 }, { def: 200 }, 2.4, 1)).toBe(2060);
  });

  it("summarizes the damage dealt by each allied hero", () => {
    const hero = ALL_HEROES[0]!;
    const result = simulate([makeUnit(hero, "ally", 0, 1)], [makeUnit(hero, "enemy", 0, 0.3)], 7);
    const summary = summarizeBattle(result);
    expect(summary.heroes).toHaveLength(1);
    expect(summary.allyDamage).toBe(summary.heroes[0]!.damage);
    expect(summary.allyDamage).toBe(result.units.find((unit) => unit.side === "enemy")!.maxHp);
    expect(summary.allyDamage).toBeGreaterThan(0);
  });
});
