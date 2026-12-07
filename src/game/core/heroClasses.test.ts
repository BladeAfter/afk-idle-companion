import { describe, expect, it } from "vitest";
import { ALL_HEROES, heroById } from "@/game/heroes";
import { MONSTERS } from "./monsters";
import { classAssignment, OFFICIAL_CLASSES, unitCategory } from "./classCatalog";
import { GUILD_BOSS, GUILD_BOSS_HP, runEncounter } from "./battleEncounter";
import { arenaStrongestIds, arenaTeamFromSave } from "./arenaHero";
import type { HeroClass, HeroDef } from "@/game/heroes";
import { combatClass, hasClassSynergy } from "./heroClasses";
import { makeUnit, simulate } from "./battle";

const template = ALL_HEROES[0]!;

function heroFor(id: string, heroClass: HeroClass, stats: Partial<Pick<HeroDef, "maxHp" | "attack" | "defense" | "speed">> = {}): HeroDef {
  return {
    ...template,
    id: `test-${id}`,
    name: id,
    class: heroClass,
    maxHp: stats.maxHp ?? 100_000,
    attack: stats.attack ?? 900,
    defense: stats.defense ?? 120,
    speed: stats.speed ?? 100,
    specialId: null,
  };
}

function unit(id: string, heroClass: HeroClass, side: "ally" | "enemy", slot: number, stats: Partial<Pick<HeroDef, "maxHp" | "attack" | "defense" | "speed">> = {}) {
  return makeUnit(heroFor(id, heroClass, stats), side, slot, 1);
}

describe("hero combat classes", () => {
  it("resolves the new roles while keeping legacy Fighter as Warrior", () => {
    expect(combatClass(heroById("clover-8")!)).toBe("Tank");
    expect(combatClass(heroById("clover-23")!)).toBe("Support");
    expect(combatClass(heroById("clover-73")!)).toBe("Support");
    expect(combatClass({ id: "other-fighter", class: "Fighter" })).toBe("Warrior");
    expect(combatClass({ id: "other-support", class: "Support" })).toBe("Support");
  });

  it("assigns an official class and a technique-based reason to every catalog unit", () => {
    expect(ALL_HEROES).toHaveLength(206);
    expect(MONSTERS).toHaveLength(130);
    expect(MONSTERS.filter((hero) => unitCategory(hero) === "boss")).toHaveLength(30);
    expect(MONSTERS.filter((hero) => unitCategory(hero) === "elite")).toHaveLength(5);
    const all = [...ALL_HEROES, ...MONSTERS];
    expect(new Set(all.map((hero) => hero.id)).size).toBe(all.length);
    for (const hero of all) {
      expect(OFFICIAL_CLASSES).toContain(hero.class);
      expect(classAssignment(hero).reason).not.toMatch(/registrada|Compatibilidade/);
      expect(hero.gearClass).toBeDefined();
    }
  });

  it("replays authoritative encounters with the saved slots, levels and remaining raid health", () => {
    const save = {
      formation: ["bc-asta", null, "bc-noelle", null, "bc-asta"],
      heroLevels: { "bc-noelle": 21 },
    };
    const encounter = { mode: "raid", day: 20261205, remainingHp: 500_000 } as const;
    const result = runEncounter(save, encounter, 49);
    expect(result).toEqual(runEncounter(save, encounter, 49));
    const team = result.units.filter((unit) => unit.side === "ally");
    expect(team.map((unit) => unit.slot)).toEqual([0, 2]);
    expect(team[1]?.hero.level).toBe(21);
    expect(result.units.find((unit) => unit.hero.id === GUILD_BOSS.id)).toMatchObject({
      maxHp: GUILD_BOSS_HP, hp: 500_000,
    });
  });

  it("uses only unlocked heroes for PvE encounters and Arena teams on earned saves", () => {
    const save = { heroOwnership: "earned", ownedHeroIds: ["bc-asta"], formation: ["bc-yuno", null, "bc-asta"] };
    const result = runEncounter(save, { mode: "campaign", index: 1 }, 49);
    expect(result.units.filter((unit) => unit.side === "ally").map((unit) => [unit.hero.id, unit.slot])).toEqual([["bc-asta", 2]]);
    expect(arenaTeamFromSave(["bc-yuno", "bc-asta"], save).map((hero) => hero.id)).toEqual(["bc-asta"]);
    expect(arenaStrongestIds(save)).toEqual(["bc-asta"]);
  });

  it("uses magic damage, applies periodic damage and honors class tuning in the simulation", () => {
    const caster = makeUnit(heroById("bc-magna")!, "ally", 2, 1);
    const target = unit("guard", "Tank", "enemy", 0, { maxHp: 300_000, attack: 1, speed: 1 });
    const tuning = { units: { "bc-magna": { effects: [{ kind: "burn" as const, chance: 1, strength: .1, duration: 2 }] } } };
    const result = simulate([caster], [target], 19, 6, tuning);
    expect(result.events.some((event) => event.attacker === caster.uid && event.damageType === "magic" && event.damage > 0)).toBe(true);
    expect(result.events.some((event) => event.kind === "effect" && event.effect?.type === "burn" && event.damage > 0)).toBe(true);
    const tuned = simulate([caster], [target], 19, 6, { units: { "bc-magna": { class: "Ranger", effects: [] } } });
    expect(tuned.events.some((event) => event.attacker === caster.uid && event.damageType === "physical")).toBe(true);
    expect(tuned.events.some((event) => event.effect?.type === "burn")).toBe(false);
  });

  it("makes tanks mitigate damage, taunt attackers and share capped shields", () => {
    const attacker = unit("enemy", "Mage", "enemy", 0, { attack: 12_000, speed: 2_000 });
    const tankHit = simulate([unit("tank", "Tank", "ally", 0, { speed: 1 })], [attacker], 5, 1).events.find((event) => event.attacker === "enemy-0" && event.kind !== "effect")!;
    const warriorHit = simulate([unit("warrior", "Warrior", "ally", 0, { speed: 1 })], [attacker], 5, 1).events.find((event) => event.attacker === "enemy-0" && event.kind !== "effect")!;
    expect(tankHit.damage).toBeLessThan(warriorHit.damage);

    const result = simulate(
      [unit("front", "Warrior", "ally", 0, { speed: 900 }), unit("guard", "Tank", "ally", 1, { speed: 1_000 })],
      [unit("raider", "Mage", "enemy", 0, { attack: 300, speed: 100 })],
      4,
      2,
    );
    expect(result.events.some((event) => event.effect?.type === "taunt")).toBe(true);
    expect(result.events.some((event) => event.effect?.type === "shield" && (event.effect.amount ?? 0) > 0)).toBe(true);
    const enemyActions = result.events.filter((event) => event.attacker === "enemy-0" && event.kind !== "effect" && event.primary !== false);
    expect(enemyActions.at(-1)?.target).toBe("ally-1");
    expect(Math.max(...result.events.map((event) => event.shieldRemaining ?? 0))).toBeLessThanOrEqual(30_000);
  });

  it("cleaves with Warriors and rewards the Warrior plus Support pairing", () => {
    const warrior = unit("striker", "Warrior", "ally", 0, { attack: 4_000, speed: 2_000 });
    const foes = [0, 1].map((slot) => unit(`foe-${slot}`, "Mage", "enemy", slot, { maxHp: 1_000_000, speed: 1 }));
    const cleave = simulate([warrior], foes, 2, 2).events;
    expect(cleave.some((event) => event.attacker === "ally-0" && event.primary === false && event.kind === "skill")).toBe(true);

    const solo = simulate([warrior], [unit("target", "Mage", "enemy", 0, { maxHp: 1_000_000, speed: 1 })], 8, 1).events.find((event) => event.attacker === "ally-0")!;
    const paired = simulate(
      [warrior, unit("buffer", "Support", "ally", 1, { attack: 100, speed: 1 })],
      [unit("target", "Mage", "enemy", 0, { maxHp: 1_000_000, speed: 1 })],
      8,
      1,
    ).events.find((event) => event.attacker === "ally-0")!;
    expect(paired.damage).toBeGreaterThan(solo.damage);
    expect(hasClassSynergy([warrior.hero, heroFor("buffer", "Support")], "warrior-support")).toBe(true);
  });

  it("lets Assassins reach the backline and burst vulnerable targets", () => {
    const backliner = unit("fragile", "Mage", "enemy", 2, { maxHp: 100_000, speed: 1 });
    backliner.hp = 30_000;
    const result = simulate(
      [unit("assassin", "Assassin", "ally", 0, { attack: 2_000, speed: 2_000 })],
      [unit("guard-a", "Tank", "enemy", 0, { speed: 1 }), unit("guard-b", "Warrior", "enemy", 1, { speed: 1 }), backliner],
      3,
      1,
    );
    expect(result.events.find((event) => event.attacker === "ally-0")?.target).toBe("enemy-2");
    expect(result.events.find((event) => event.attacker === "ally-0")?.damage).toBeGreaterThan(0);
  });

  it("hits a populated row with Mages' special attacks", () => {
    const result = simulate(
      [unit("mage", "Mage", "ally", 0, { attack: 500, speed: 2_000 })],
      [2, 3, 4].map((slot) => unit(`back-${slot}`, "Warrior", "enemy", slot, { maxHp: 1_000_000, speed: 1 })),
      6,
      2,
    );
    const secondaryHits = result.events.filter((event) => event.attacker === "ally-0" && event.kind === "skill" && event.primary === false);
    expect(secondaryHits).toHaveLength(2);
    expect(secondaryHits.every((event) => event.damage > 0)).toBe(true);
    expect(hasClassSynergy([heroFor("mage", "Mage"), heroFor("control", "Controller")], "mage-controller")).toBe(true);
  });

  it("heals injured allies, adds healing over time and cleanses control", () => {
    const result = simulate(
      [unit("front", "Warrior", "ally", 0, { maxHp: 100_000, speed: 20 }), unit("healer", "Healer", "ally", 1, { maxHp: 100_000, speed: 10 })],
      [unit("attacker-a", "Warrior", "enemy", 0, { attack: 13_000, speed: 500 }), unit("attacker-b", "Mage", "enemy", 1, { attack: 13_000, speed: 450 })],
      9,
      5,
    );
    const heals = result.events.filter((event) => event.effect?.type === "heal");
    expect(heals.length).toBeGreaterThanOrEqual(2);
    expect(heals.every((event) => event.targetHp <= result.units.find((candidate) => candidate.uid === event.target)!.maxHp)).toBe(true);
    expect(hasClassSynergy([heroFor("tank", "Tank"), heroFor("healer", "Healer")], "tank-healer")).toBe(true);
  });

  it("gives Support a timed team buff and lets it accelerate an ally's ultimate", () => {
    const result = simulate(
      [unit("warrior", "Warrior", "ally", 0, { attack: 1_000, speed: 100 }), unit("support", "Support", "ally", 1, { attack: 2_000, speed: 2_000 })],
      [unit("target", "Mage", "enemy", 0, { maxHp: 1_000_000, speed: 1 })],
      10,
      3,
    );
    expect(result.events.some((event) => event.effect?.type === "buff" && event.effect.duration === 2)).toBe(true);
    expect(result.events.some((event) => event.effect?.type === "energy" && event.target === "ally-0")).toBe(true);
    expect(result.events.filter((event) => event.attacker === "ally-0").some((event) => event.kind === "ultimate")).toBe(true);
  });

  it("controls dangerous enemies with diminishing durations and avoids reapplying active control", () => {
    const result = simulate(
      [unit("controller", "Controller", "ally", 0, { attack: 300, speed: 2_000 })],
      [unit("threat", "Mage", "enemy", 2, { attack: 3_000, speed: 100 }), unit("second", "Warrior", "enemy", 3, { attack: 1_000, speed: 90 })],
      12,
      6,
    );
    const slows = result.events.filter((event) => event.effect?.type === "slow");
    expect(slows.map((event) => event.target)).toEqual(["enemy-2", "enemy-2"]);
    expect(slows.map((event) => event.effect?.duration)).toEqual([2, 1]);
    expect(result.events.some((event) => event.effect?.type === "attack-down")).toBe(true);
    expect(result.events.some((event) => event.effect?.type === "stun")).toBe(true);
    expect(result.events.some((event) => event.effect?.type === "silence")).toBe(true);

    const pairedControllers = simulate(
      [unit("controller-a", "Controller", "ally", 0, { attack: 100, speed: 2_000 }), unit("controller-b", "Controller", "ally", 1, { attack: 100, speed: 1_900 })],
      [unit("danger-a", "Mage", "enemy", 2, { attack: 3_000, speed: 100 }), unit("danger-b", "Warrior", "enemy", 3, { attack: 1_000, speed: 90 })],
      17,
      2,
    );
    const pairedSlows = pairedControllers.events.filter((event) => event.effect?.type === "slow");
    expect(pairedSlows).toHaveLength(2);
    expect(new Set(pairedSlows.map((event) => event.target)).size).toBe(2);
  });

  it("activates the Tank-Healer, Tank-Support, Mage-Controller and Assassin-Controller synergies", () => {
    const injuredHealer = unit("healer", "Healer", "ally", 0, { speed: 2_000 });
    injuredHealer.hp = 50_000;
    const weakEnemy = unit("weak", "Warrior", "enemy", 0, { attack: 1, speed: 1, maxHp: 1_000_000 });
    const healerSolo = simulate([injuredHealer], [weakEnemy], 13, 2).events.find((event) => event.effect?.type === "heal")!;
    const healerWithTank = simulate(
      [injuredHealer, unit("guard", "Tank", "ally", 1, { speed: 50 })],
      [weakEnemy], 13, 2,
    ).events.find((event) => event.effect?.type === "heal")!;
    expect(healerWithTank.effect!.amount).toBeGreaterThan(healerSolo.effect!.amount!);

    const tank = unit("guard", "Tank", "ally", 0, { speed: 2_000 });
    const support = unit("buffer", "Support", "ally", 1, { speed: 1 });
    const shieldSolo = simulate([tank], [weakEnemy], 14, 2).events.find((event) => event.effect?.type === "shield" && event.target === "ally-0")!;
    const shieldPaired = simulate([tank, support], [weakEnemy], 14, 2).events.find((event) => event.effect?.type === "shield" && event.target === "ally-0")!;
    expect(shieldPaired.effect!.amount).toBeGreaterThan(shieldSolo.effect!.amount!);

    const mage = unit("mage", "Mage", "ally", 0, { speed: 2_000 });
    const controller = unit("controller", "Controller", "ally", 1, { speed: 1 });
    const backline = [2, 3, 4].map((slot) => unit(`back-${slot}`, "Warrior", "enemy", slot, { speed: 1, maxHp: 1_000_000 }));
    const mageSolo = simulate([mage], backline, 15, 2).events.find((event) => event.attacker === "ally-0" && event.kind === "skill" && event.primary === false)!;
    const magePaired = simulate([mage, controller], backline, 15, 2).events.find((event) => event.attacker === "ally-0" && event.kind === "skill" && event.primary === false)!;
    expect(magePaired.multiplier).toBeGreaterThan(mageSolo.multiplier);

    const assassin = unit("assassin", "Assassin", "ally", 0, { speed: 900, attack: 1_000 });
    const controlFirst = unit("controller", "Controller", "ally", 1, { speed: 1_000, attack: 300 });
    const dangerousBackliner = unit("backline", "Mage", "enemy", 2, { speed: 1, maxHp: 1_000_000 });
    const assassinSolo = simulate([assassin], [dangerousBackliner], 16, 2).events.filter((event) => event.attacker === "ally-0").at(-1)!;
    const assassinPaired = simulate([controlFirst, assassin], [dangerousBackliner], 16, 2).events.find((event) => event.attacker === "ally-0" && event.kind === "skill" && event.primary !== false)!;
    expect(assassinPaired.multiplier).toBeGreaterThan(assassinSolo.multiplier);
  });
});
