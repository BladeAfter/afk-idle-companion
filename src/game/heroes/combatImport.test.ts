import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { ALL_HEROES, heroById } from "./index";
import { MONSTERS, BOSS_LIST, REGULARS } from "../core/monsters";
import { enemyTeam } from "../core/enemies";
import { summonPool } from "../core/summonPool";
import { combatRole } from "../core/heroClasses";
import { migrateRoster, rosterId } from "./migrateRoster";
import aliases from "./legacyAliases.json";
describe("imported combat package", () => {
  it("ships all 236 heroes and their joint profiles", () => {
    expect(ALL_HEROES).toHaveLength(236);
    expect(ALL_HEROES.filter((h) => h.universe === "dragon-ball")).toHaveLength(20);
    for (const h of ALL_HEROES) {
      expect(existsSync(`public${h.battleAsset}`)).toBe(true);
      expect(existsSync(`public${h.combatRig}`)).toBe(true);
      const rig = JSON.parse(readFileSync(`public${h.combatRig}`, "utf8"));
      expect(rig.bones.length).toBeGreaterThanOrEqual(28);
    }
  });
  it.each([
    {
      start: 126, size: 30,
      byRarity: { n: 6, sr: 12, lr: 12 },
      byClass: { Tank: 7, Assassin: 7, Support: 7, Ranger: 6, Warrior: 2, Mage: 1 },
      healers: 3, controllers: 2,
    },
    {
      start: 156, size: 50,
      byRarity: { n: 20, r: 10, sr: 10, lr: 10 },
      byClass: { Tank: 13, Assassin: 12, Support: 12, Ranger: 10, Warrior: 2, Mage: 1 },
      healers: 4, controllers: 3,
    },
    {
      start: 206, size: 30,
      byRarity: { n: 2, r: 6, sr: 22 },
      byClass: { Tank: 7, Assassin: 7, Support: 8, Ranger: 8 },
      healers: 3, controllers: 2,
    },
  ])("registers the $size heroes starting at $start in their classes and eligible summon pools", ({
    start, size, byRarity, byClass, healers, controllers,
  }) => {
    const additions = ALL_HEROES.filter(hero => {
      const id = hero.sourceId ?? -1;
      return id >= start && id < start + size;
    });
    expect(additions).toHaveLength(size);
    for (const [rarity, count] of Object.entries(byRarity)) {
      expect(additions.filter(hero => hero.rarity === rarity)).toHaveLength(count);
    }
    for (const [role, count] of Object.entries(byClass)) {
      expect(additions.filter(hero => hero.class === role)).toHaveLength(count);
    }
    const heroic = new Set(summonPool("heroic", {}).map(hero => hero.id));
    const basic = new Set(summonPool("basic", {}).map(hero => hero.id));
    for (const hero of additions) {
      expect(heroic.has(hero.id)).toBe(hero.rarity === "lr");
      expect(basic.has(hero.id)).toBe(hero.rarity !== "lr");
    }
    expect(additions.filter(hero => combatRole(hero) === "Healer")).toHaveLength(healers);
    expect(additions.filter(hero => combatRole(hero) === "Controller")).toHaveLength(controllers);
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
