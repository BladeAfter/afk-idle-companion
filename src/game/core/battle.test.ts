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

  it("applies physical resistance and opening shields in the real simulation", () => {
    const hero = ALL_HEROES[0]!;
    const ally = makeUnit({ ...hero, class: "Warrior", attack: 500 }, "ally", 0, 1);
    const plain = makeUnit({ ...hero, id: "plain", class: "Warrior", maxHp: 100000, defense: 0 }, "enemy", 0, 1);
    const protectedEnemy = makeUnit({ ...hero, id: "protected", class: "Warrior", maxHp: 100000, defense: 0, enemyTraits: { physicalResistance: .3, openingShield: .2 } }, "enemy", 0, 1);
    const normalHit = simulate([ally], [plain], 7).events.find(event => event.kind === "attack" && event.attacker === "ally-0");
    const protectedHit = simulate([ally], [protectedEnemy], 7).events.find(event => event.kind === "attack" && event.attacker === "ally-0");
    expect(protectedHit?.absorbed).toBeGreaterThan(0);
    expect((protectedHit?.damage ?? 0) + (protectedHit?.absorbed ?? 0)).toBeLessThan((normalHit?.damage ?? 0) + (normalHit?.absorbed ?? 0));
  });

  it("reduces healing against a Tower healing-reduction aura", () => {
    const hero = ALL_HEROES[0]!;
    const healer = makeUnit({ ...hero, id: "clover-999", class: "Support", element: "water", maxHp: 10000, attack: 200, skills: [{ kind: "skill", name: "Bênção das Marés", description: "" }] }, "ally", 0, 1);
    const wounded = makeUnit({ ...hero, id: "wounded", class: "Tank", maxHp: 10000 }, "ally", 1, 1);
    wounded.hp = 1000;
    const normal = simulate([healer, wounded], [makeUnit({ ...hero, id: "normal", maxHp: 100000, attack: 1 }, "enemy", 0, 1)], 9, 3);
    const reduced = simulate([{ ...healer }, { ...wounded }], [makeUnit({ ...hero, id: "aura", maxHp: 100000, attack: 1, enemyTraits: { healingReduction: .3 } }, "enemy", 0, 1)], 9, 3);
    const healing = (result: typeof normal) => result.events.filter(event => event.effect?.type === "heal").reduce((sum, event) => sum + (event.effect?.amount ?? 0), 0);
    expect(healing(reduced)).toBeLessThan(healing(normal));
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
