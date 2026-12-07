import { describe, expect, it } from "vitest";
import { ALL_HEROES } from "@/game/heroes";
import { battleTeam, freshGame, replaceGame } from "./store";
import { initialCloudSave, applyEconomyOps, preserveServerEconomy } from "@/lib/economy-policy";
import { ownedHeroes } from "./heroOwnership";
import { SUMMON_COST } from "./economy";
import { summonPool } from "./summonPool";

describe("initial progression", () => {
  it("starts with zero acquired equipment and empty hero slots locally and in cloud", () => {
    expect(freshGame().gearInv).toEqual({});
    expect(freshGame().gearOn).toEqual({});
    expect(initialCloudSave(1000)["gearInv"]).toEqual({});
    expect(initialCloudSave(1000)["gearOn"]).toEqual({});
  });
  it("starts every new account with zero gold locally and in the cloud", () => {
    expect(freshGame().gold).toBe(0);
    expect(initialCloudSave(1000)["gold"]).toBe(0);
  });

  it("starts every new account with zero gems locally and in the cloud", () => {
    expect(freshGame().diamonds).toBe(0);
    expect(initialCloudSave(1000)["diamonds"]).toBe(0);
  });

  it("starts without heroes or an automatic battle team", () => {
    replaceGame(freshGame());
    expect(ownedHeroes(freshGame())).toEqual([]);
    expect(ownedHeroes(initialCloudSave(1000))).toEqual([]);
    expect(initialCloudSave(1000)["formation"]).toEqual([null, null, null, null, null]);
    expect(battleTeam()).toEqual([]);
  });

  it("keeps existing accounts and their earned currency unchanged", () => {
    const existing = { gold: 1234, diamonds: 567, heroLevels: {}, economyOwned: true };
    const saved = preserveServerEconomy({ ...initialCloudSave(1000), gold: 0, diamonds: 0 }, existing);
    expect(saved["gold"]).toBe(1234);
    expect(saved["diamonds"]).toBe(567);
    expect(ownedHeroes(saved)).toHaveLength(ALL_HEROES.length);
  });

  it("rejects unowned heroes in cloud formation and hero actions", () => {
    const state = initialCloudSave(1000);
    const formation = applyEconomyOps(state, [{ kind: "set_formation", formation: ["bc-asta", null, null, null, null] }], "empty-team", 1000);
    expect(formation.data["formation"]).toEqual([null, null, null, null, null]);
    expect(applyEconomyOps(state, [{ kind: "set_profile_hero", heroId: "bc-asta" }], "empty-profile", 1000).result.ok).toBe(false);
  });

  it("retains a summoned hero after its fragments are consumed", () => {
    const state = { ...initialCloudSave(1000), diamonds: SUMMON_COST };
    const summoned = applyEconomyOps(state, [{ kind: "summon" }], "earned-hero", 1000, () => 0);
    expect(summoned.result.ok).toBe(true);
    expect(ownedHeroes({ ...summoned.data, shards: {} }).map((hero) => hero.id)).toEqual([summonPool("heroic", {})[0]!.id]);
  });
  it("starts every new player account at level 1", () => {
    expect(freshGame().playerLevel).toBe(1);
  });

  it("starts every new player account at VIP 0", () => {
    expect(freshGame().vip).toBe(0);
  });

  it("starts every hero at level 1 without saved level bonuses", () => {
    const state = freshGame();
    expect(ALL_HEROES.every((hero) => hero.level === 1 && (state.heroLevels[hero.id] ?? 1) === 1)).toBe(true);
  });
});
