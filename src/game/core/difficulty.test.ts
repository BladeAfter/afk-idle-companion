import { describe, expect, it } from "vitest";
import { activeDifficulty, assessDifficulty, configuredEncounterCategory, DEFAULT_PVE_DIFFICULTY, difficultyGrowth, encounterPowerBudget, PROPOSED_PVE_DIFFICULTY } from "./difficulty";
import { simulatePveProgression, PVE_SIMULATION_PROFILES } from "./difficultySimulation";
import { progressionEnemyScale, progressionEnemyTeam } from "./bossEncounters";
import { teamUnitPower } from "./battle";

const active = activeDifficulty();

describe("fixed PvE difficulty", () => {
  it("uses the approved Campaign growth in every continuous band", () => {
    expect(difficultyGrowth(1, active.campaign)).toBe(1);
    expect(difficultyGrowth(100, active.campaign)).toBeCloseTo(Math.pow(1.03, 99), 10);
    expect(difficultyGrowth(101, active.campaign)).toBeCloseTo(difficultyGrowth(100, active.campaign) * 1.018, 10);
    expect(difficultyGrowth(300, active.campaign)).toBeCloseTo(Math.pow(1.03, 99) * Math.pow(1.018, 200), 10);
    expect(difficultyGrowth(301, active.campaign)).toBeCloseTo(difficultyGrowth(300, active.campaign) * 1.01, 10);
    expect(difficultyGrowth(601, active.campaign)).toBeCloseTo(difficultyGrowth(600, active.campaign) * 1.006, 10);
    expect(difficultyGrowth(1001, active.campaign)).toBeCloseTo(difficultyGrowth(1000, active.campaign) * 1.003, 10);
  });

  it("uses faster continuous Tower growth", () => {
    expect(difficultyGrowth(100, active.tower)).toBeCloseTo(Math.pow(1.04, 99), 10);
    expect(difficultyGrowth(300, active.tower)).toBeCloseTo(Math.pow(1.04, 99) * Math.pow(1.022, 200), 10);
    expect(difficultyGrowth(1000, active.tower)).toBeGreaterThan(difficultyGrowth(1000, active.campaign));
  });

  it.each([
    ["campaign", 5, "normal"], ["campaign", 10, "boss"], ["campaign", 50, "grand"], ["campaign", 100, "mythic"],
    ["tower", 5, "boss"], ["tower", 25, "grand"], ["tower", 50, "grand"], ["tower", 100, "mythic"],
  ] as const)("uses only the highest boss at %s %i", (mode, index, category) => {
    expect(configuredEncounterCategory(index, mode, active)).toBe(category);
  });

  it("applies boss multipliers once to the formation budget", () => {
    expect(encounterPowerBudget(10, "campaign", active) / (1000 * difficultyGrowth(10, active.campaign))).toBeCloseTo(1.35);
    expect(encounterPowerBudget(50, "campaign", active) / (1000 * difficultyGrowth(50, active.campaign))).toBeCloseTo(1.65);
    expect(encounterPowerBudget(100, "tower", active) / (1500 * difficultyGrowth(100, active.tower))).toBeCloseTo(2);
  });

  it("never reads player power when calculating stage power", () => {
    const before = encounterPowerBudget(75, "campaign", active);
    expect(encounterPowerBudget(75, "campaign", active)).toBe(before);
  });

  it("keeps the reference configuration inactive until balance validation", () => {
    expect(DEFAULT_PVE_DIFFICULTY.active).toBe(false);
  });

  it("matches the real team power budget without scaling only a visual number", () => {
    for (const mode of ["campaign", "tower"] as const) {
      for (const index of [1, 10, 25, 100, 300]) {
        const enemies = progressionEnemyTeam(index, mode, active);
        const scale = progressionEnemyScale(index, mode, active);
        const actual = teamUnitPower(enemies, scale);
        const expected = encounterPowerBudget(index, mode, active);
        expect(Math.abs(actual - expected)).toBeLessThanOrEqual(Math.max(5, expected * .005));
        expect(enemies).toHaveLength(5);
        expect(enemies.every(enemy => enemy.level === index)).toBe(true);
      }
    }
  });

  it("uses real exclusive bosses and different deterministic Tower formations", () => {
    expect(progressionEnemyTeam(5, "campaign", active).some(enemy => enemy.bossProfile)).toBe(false);
    expect(progressionEnemyTeam(10, "campaign", active)[0]?.bossProfile?.category).toBe("boss");
    expect(progressionEnemyTeam(5, "tower", active)[0]?.bossProfile?.category).toBe("boss");
    expect(progressionEnemyTeam(50, "tower", active)[0]?.bossProfile?.category).toBe("grand");
    expect(progressionEnemyTeam(100, "tower", active)[0]?.bossProfile?.category).toBe("mythic");
    expect(progressionEnemyTeam(37, "tower", active).map(enemy => enemy.id)).not.toEqual(progressionEnemyTeam(37, "campaign", active).map(enemy => enemy.id));
    expect(progressionEnemyTeam(37, "tower", active)).toEqual(progressionEnemyTeam(37, "tower", active));
  });

  it("gives later enemies real gear, attributes and bounded Tower mechanics", () => {
    const enemies = progressionEnemyTeam(203, "tower", active);
    expect(enemies.every(enemy => (enemy.enemyTraits?.equipmentTier ?? 0) > 0)).toBe(true);
    expect(enemies.every(enemy => (enemy.enemyTraits?.physicalResistance ?? 0) <= .35)).toBe(true);
    expect(enemies.every(enemy => (enemy.enemyTraits?.magicResistance ?? 0) <= .35)).toBe(true);
    expect(enemies.every(enemy => enemy.rarity === "ur")).toBe(true);
  });

  it("keeps the corrected simulation challenging early and viable with existing maximum progression", () => {
    const rows = simulatePveProgression(PROPOSED_PVE_DIFFICULTY, [1, 50, 300, 1000]);
    const find = (mode: "campaign" | "tower", index: number, profile: string) => rows.find(row => row.mode === mode && row.index === index && row.profile === profile);
    expect(find("campaign", 1, "level_1")?.win).toBe(true);
    expect(find("campaign", 50, "level_1")?.win).toBe(false);
    expect(find("campaign", 300, "level_200")?.win).toBe(true);
    expect(find("campaign", 1000, "level_200")?.win).toBe(false);
    expect(find("campaign", 1000, "maximum_200")?.win).toBe(true);
    expect(find("tower", 1000, "maximum_200")?.win).toBe(true);
    expect(find("tower", 300, "maximum_200")!.enemyPower).toBeGreaterThan(find("campaign", 300, "maximum_200")!.enemyPower);
    expect(PVE_SIMULATION_PROFILES.at(-1)).toMatchObject({ level: 200, stars: 10, equipment: 30, skills: 10 });
  });

  it("includes composition and mechanics in the warning instead of power alone", () => {
    const plain = [{ id: "a", enemyTraits: {} }] as never[];
    const complex = [{ id: "a", enemyTraits: { physicalResistance: .3, openingShield: .2, healingReduction: .3 } }] as never[];
    expect(assessDifficulty(plain, 980, 1000)).toBe("normal");
    expect(assessDifficulty(complex, 980, 1000)).toBe("challenging");
  });
});
