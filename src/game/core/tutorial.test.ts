import { describe, expect, it } from "vitest";
import { heroById } from "@/game/heroes";
import { initialCloudSave, preserveServerEconomy } from "@/lib/economy-policy";
import { applyTutorialIntent, rollStarterHeroes, STARTER_ODDS, syncTutorial, tutorialState } from "./tutorial";

describe("initial tutorial rules", () => {
  it("grants 20 Basic and 5 Medium potions only on the explicit starter claim", () => {
    const initial = initialCloudSave(1000);
    expect(initial["potionInv"] ?? {}).toEqual({});
    const result = applyTutorialIntent(initial, "starter", undefined, 2000, () => 0);
    expect(result["potionInv"]).toEqual({ basic: 20, medium: 5 });
    const replay = applyTutorialIntent(result, "starter", undefined, 3000, () => 0);
    expect(replay["potionInv"]).toEqual({ basic: 20, medium: 5 });
    expect(replay["exp"]).toBe(0);
  });
  it("grants exactly five distinct existing heroes without charging gold or gems", () => {
    const result = applyTutorialIntent(initialCloudSave(1000), "starter", undefined, 2000, () => 0);
    const tutorial = tutorialState(result["tutorial"]);
    expect(tutorial?.starterHeroIds).toHaveLength(5);
    expect(new Set(tutorial?.starterHeroIds).size).toBe(5);
    expect(tutorial?.starterHeroIds.every((id) => heroById(id))).toBe(true);
    expect(result["gold"]).toBe(0);
    expect(result["diamonds"]).toBe(0);
    expect(Object.values(result["heroLevels"] as Record<string, number>)).toEqual([1, 1, 1, 1, 1]);
  });
  it("uses only the approved N55 R30 SR15 tiers with no higher or guaranteed SR", () => {
    expect(STARTER_ODDS).toEqual([{ rarity: "n", weight: 55 }, { rarity: "r", weight: 30 }, { rarity: "sr", weight: 15 }]);
    for (const [value, rarity] of [[0, "n"], [55 / 85, "r"]] as const) {
      const rolled = rollStarterHeroes(() => value);
      expect(rolled.map((id) => heroById(id)?.rarity)).toEqual(Array(5).fill(rarity));
      expect(rolled.every((id) => !["black-clover", "dragon-ball"].includes(heroById(id)?.universe ?? ""))).toBe(true);
    }
    const highRoll = rollStarterHeroes(() => 0.99);
    expect(highRoll.every((id) => ["n", "r", "sr"].includes(heroById(id)?.rarity ?? ""))).toBe(true);
    expect(highRoll.every((id) => !["black-clover", "dragon-ball"].includes(heroById(id)?.universe ?? ""))).toBe(true);
    expect(new Set(highRoll).size).toBe(5);
  });
  it("never rerolls or grants again after a restart or a repeated claim", () => {
    const once = applyTutorialIntent(initialCloudSave(1000), "starter", undefined, 2000, () => 0);
    const again = applyTutorialIntent(JSON.parse(JSON.stringify(once)), "starter", undefined, 3000, () => { throw new Error("must not reroll"); });
    expect(again).toEqual(once);
  });
  it("preserves previous potion stock and does not grant retroactively to claimed accounts", () => {
    const once = applyTutorialIntent({ ...initialCloudSave(1000), potionInv: { basic: 7, divine: 2 } }, "starter", undefined, 2000, () => 0);
    expect(once["potionInv"]).toEqual({ basic: 27, medium: 5, divine: 2 });
    const oldClaim = { ...once, potionInv: { basic: 7, divine: 2 } };
    expect(applyTutorialIntent(oldClaim, "starter")["potionInv"]).toEqual({ basic: 7, divine: 2 });
  });
  it("cannot advance formation, battle or upgrading from a dialogue click", () => {
    const once = applyTutorialIntent(initialCloudSave(1000), "starter", undefined, 2000, () => 0);
    expect(tutorialState(applyTutorialIntent(once, "continue")["tutorial"])?.step).toBe("formation");
    const ids = tutorialState(once["tutorial"])?.starterHeroIds ?? [];
    expect(tutorialState(syncTutorial({ ...once, formation: ids })["tutorial"])?.step).toBe("battle");
    expect(tutorialState(syncTutorial({ ...once, formation: ids, stats: { battles: 1 } })["tutorial"])?.step).toBe("upgrade");
  });
  it("preserves progress while pausing/resuming and never enrolls legacy accounts", () => {
    const initial = initialCloudSave(1000);
    const paused = applyTutorialIntent(initial, "pause");
    expect(tutorialState(paused["tutorial"])?.paused).toBe(true);
    expect(tutorialState(applyTutorialIntent(paused, "resume")["tutorial"])?.step).toBe("welcome");
    expect(applyTutorialIntent({ gold: 1234 }, "starter")).toEqual({ gold: 1234 });
  });
  it("protects starter claim and learning state against client save tampering", () => {
    const initial = initialCloudSave(1000);
    const result = preserveServerEconomy({ ...initial, tutorial: { finished: true, starterClaimedAt: null } }, initial);
    expect(result["tutorial"]).toEqual(initial["tutorial"]);
  });
});