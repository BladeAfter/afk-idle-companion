import { describe, expect, it } from "vitest";
import { EXCLUSIVE_BOSSES } from "./bossCatalog";
import { progressionEnemyTeam, selectedBoss } from "./bossEncounters";
import { encounterCategory, bossPhase, ENCOUNTER_MULTIPLIERS } from "./bossRules";
import { makeUnit, simulate, teamUnitPower } from "./battle";
import { towerScale } from "./battleEncounter";
import { stageRewards, enemyScale } from "./economy";
import { ALL_HEROES } from "@/game/heroes";
import type { BossMechanic } from "./bossRules";

const requiredBoss = (id: string) => {
  const boss = EXCLUSIVE_BOSSES.find(b => b.bossProfile?.id === id);
  if (!boss) throw new Error(`Missing boss ${id}`);
  return boss;
};
function duel(mechanic: BossMechanic, hp = 1000000, category: "boss" | "mythic" = "boss") {
  const source = requiredBoss("infernal-lord");
  const hero = ALL_HEROES[0];
  if (!hero || !source.bossProfile) throw new Error("Missing fixture");
  const ally = makeUnit({ ...hero, id: "test-fighter", class: "Warrior", level: 1, element: "light", maxHp: 1000000, attack: 300, defense: 0, speed: 70 }, "ally", 0, 1);
  const boss = makeUnit({ ...source, class: "Mage", maxHp: 1000000, attack: 200, defense: 0, speed: 100, bossProfile: { ...source.bossProfile, primary: mechanic, secondary: mechanic, category, cooldown: 3 } }, "enemy", 0, 1);
  boss.hp = hp;
  const auxiliary = makeUnit({ ...hero, id: "auxiliary", class: "Warrior", maxHp: 1, attack: 1, defense: 0 }, "enemy", 1, 1);
  auxiliary.hp = 0;
  return simulate([ally], [boss, auxiliary], 17, 16);
}

describe("premium boss encounters", () => {
  it("provides at least 20 exclusive enemies with unique sprites and actual profiles", () => {
    expect(EXCLUSIVE_BOSSES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(EXCLUSIVE_BOSSES.map(b => b.battleAsset)).size).toBe(EXCLUSIVE_BOSSES.length);
    expect(EXCLUSIVE_BOSSES.every(b => b.bossProfile && !ALL_HEROES.some(h => h.id === b.id))).toBe(true);
  });
  it.each([[1,"normal"],[4,"normal"],[5,"miniboss"],[6,"elite"],[9,"elite"],[10,"boss"],[15,"miniboss"],[20,"boss"],[50,"grand"],[100,"mythic"],[150,"grand"],[200,"mythic"]] as const)("classifies %i as %s with higher intervals first", (index, category) => {
    expect(encounterCategory(index)).toBe(category);
    for (const mode of ["campaign", "tower"] as const) {
      const team = progressionEnemyTeam(index, mode);
      expect(team).toHaveLength(5);
      expect(team.some(b => b.bossProfile)).toBe(!["normal","elite"].includes(category));
    }
  });
  it.each(Object.entries({ normal:[1,1,1], elite:[1.5,1.15,1.15], miniboss:[3,1.3,1.25], boss:[6,1.5,1.4], grand:[10,1.8,1.6], mythic:[15,2,1.8] }))("retains the requested %s test coefficients", (category, values) => {
    const rule = ENCOUNTER_MULTIPLIERS[category as keyof typeof ENCOUNTER_MULTIPLIERS];
    expect([rule.hp,rule.attack,rule.defense]).toEqual(values);
  });
  it("continues to scale at later chapters independently of player power", () => {
    for (const mode of ["campaign", "tower"] as const) {
      const scale = mode === "campaign" ? enemyScale : towerScale;
      expect(teamUnitPower(progressionEnemyTeam(200,mode),scale(200))).toBeGreaterThan(teamUnitPower(progressionEnemyTeam(100,mode),scale(100)));
    }
    const boss = selectedBoss(10,"campaign");
    expect(progressionEnemyTeam(10,"campaign")[0]?.maxHp).toBe(boss?.maxHp);
  });
  it("changes grand/mythic phases at precisely 70% and 30%, not ordinary bosses", () => {
    expect(bossPhase(71,100,"mythic")).toBe(1);
    expect(bossPhase(70,100,"mythic")).toBe(2);
    expect(bossPhase(31,100,"grand")).toBe(2);
    expect(bossPhase(30,100,"grand")).toBe(3);
    expect(bossPhase(20,100,"boss")).toBe(1);
    expect(duel("transform",700000,"mythic").events.some(e => e.effect?.type === "boss-phase" && e.effect.amount === 2)).toBe(true);
    expect(duel("transform",300000,"mythic").events.some(e => e.effect?.type === "boss-phase" && e.effect.amount === 3)).toBe(true);
  });
  it.each(["burn","freeze","summon","shield","corruption","counter","poison","stun","silence"] as const)("executes %s as a real battle effect", mechanic => {
    const result = duel(mechanic);
    expect(result.events.some(e => e.effect?.type === mechanic)).toBe(true);
    if (mechanic === "summon") expect(result.events.find(e => e.effect?.type === "summon")?.targetHp).toBeGreaterThan(0);
    if (mechanic === "burn" || mechanic === "poison") expect(result.events.some(e => e.effect?.type === mechanic && e.damage > 0)).toBe(true);
  });
  it("telegraphs specials before damage and applies an actual cooldown", () => {
    const events = duel("burn").events;
    const warning = events.findIndex(e => e.effect?.type === "boss-warning");
    const skill = events.findIndex(e => e.attacker === "enemy-0" && e.kind === "skill");
    expect(warning).toBeGreaterThanOrEqual(0);
    expect(skill).toBeGreaterThan(warning);
    expect(events.filter(e => e.effect?.type === "boss-warning").length).toBeLessThan(16);
  });
  it("life steal heals and transformation grants a shield and attack buff", () => {
    expect(duel("lifesteal",900000).events.some(e => e.effect?.type === "heal" && (e.effect.amount ?? 0)>0)).toBe(true);
    const events=duel("transform").events;
    expect(events.some(e=>e.effect?.type==="shield" && (e.shieldRemaining ?? 0)>0)).toBe(true);
    expect(events.some(e=>e.effect?.type==="buff")).toBe(true);
  });
  it("does not mutate battle definitions or the existing reward formula", () => {
    const before = JSON.stringify(EXCLUSIVE_BOSSES);
    const reward = stageRewards(10);
    progressionEnemyTeam(100,"campaign"); duel("burn");
    expect(JSON.stringify(EXCLUSIVE_BOSSES)).toBe(before);
    expect(stageRewards(10)).toEqual(reward);
  });
});
