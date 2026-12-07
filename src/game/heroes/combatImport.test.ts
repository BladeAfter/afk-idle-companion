import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { ALL_HEROES, heroById } from "./index";
import { MONSTERS, BOSS_LIST, REGULARS } from "../core/monsters";
import { enemyTeam } from "../core/enemies";
import { migrateRoster, rosterId } from "./migrateRoster";
import aliases from "./legacyAliases.json";
describe("imported combat package", () => {
  it("ships all 127 heroes and their original joint profiles when available", () => {
    expect(ALL_HEROES).toHaveLength(127);
    expect(ALL_HEROES.filter((h) => h.universe === "dragon-ball")).toHaveLength(21);
    for (const h of ALL_HEROES) {
      expect(existsSync(`public${h.battleAsset}`)).toBe(true);
      if (!h.combatRig) {
        expect(h.animationConfig.states.attack).toBeNull();
        continue;
      }
      expect(existsSync(`public${h.combatRig}`)).toBe(true);
      const rig = JSON.parse(readFileSync(`public${h.combatRig}`, "utf8"));
      expect(rig.bones.length).toBeGreaterThanOrEqual(28);
    }
  });
  it("adds adult Goku as a separate LR hero without changing the existing Goku", () => {
    const adult = heroById("db-goku-adult");
    const original = heroById("db-goku");
    expect(adult).toMatchObject({ name: "Goku Adulto", rarity: "lr", level: 1, portraitAsset: "/combat/units/hero-127.png" });
    expect(original).toMatchObject({ name: "Goku", rarity: "ur", portraitAsset: "/combat/units/hero-106.png" });
    expect(adult?.portraitAsset).not.toBe(original?.portraitAsset);
    expect(existsSync(`public${adult?.battleAsset}`)).toBe(true);
  });
  it("replaces all creatures with 100 regular enemies and 30 bosses", () => {
    expect(REGULARS).toHaveLength(100);
    expect(BOSS_LIST).toHaveLength(30);
    for (const h of MONSTERS) expect(existsSync(`public${h.battleAsset}`)).toBe(true);
    for (let stage = 1; stage <= 600; stage++) {
      const team = enemyTeam(stage);
      expect(team).toHaveLength(5);
      expect(new Set(team.map((h) => h.id)).size).toBe(5);
      expect(team.every(Boolean)).toBe(true);
    }
  });
  it("migrates retired collection IDs without deleting progress or currency", () => {
    for (const id of Object.keys(aliases)) expect(heroById(id)).toBeDefined();
    const old = Object.keys(aliases)[0]!,
      target = rosterId(old);
    const save = migrateRoster({
      gold: 1234,
      heroLevels: { [old]: 12, [target]: 4 },
      shards: { [old]: 8, [target]: 3 },
    });
    expect(save.gold).toBe(1234);
    expect(save.heroLevels[target]).toBe(12);
    expect(save.shards[target]).toBe(11);
    expect(migrateRoster(save)).toEqual(save);
  });
});
