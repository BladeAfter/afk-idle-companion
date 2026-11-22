import { describe, expect, it } from "vitest";
import { addMissionProgress, MISSIONS, missionFragmentHero, missionPeriodKey, missionProgress } from "./missions";

describe("daily and weekly missions", () => {
  const date = new Date("2026-11-21T17:11:00Z");

  it("counts three campaign victories for the daily mission", () => {
    let stats = {};
    stats = addMissionProgress(stats, "stagesWon", 3, date);
    const mission = MISSIONS.find((item) => item.id === "daily-stages")!;
    expect(missionProgress(mission, stats, date)).toBe(3);
  });

  it("keeps daily and weekly progress in separate renewable periods", () => {
    const stats = addMissionProgress({}, "upgrades", 5, date);
    expect(missionPeriodKey("daily", date)).toBe("daily:2026-11-21");
    expect(missionPeriodKey("weekly", date)).toBe("weekly:2026-W47");
    expect(missionProgress(MISSIONS.find((item) => item.id === "weekly-upgrades")!, stats, date)).toBe(5);
    expect(missionProgress(MISSIONS.find((item) => item.id === "daily-upgrades")!, stats, new Date("2026-11-22T00:00:00Z"))).toBe(0);
  });

  it("grants real hero fragments from every daily and weekly mission", () => {
    expect(MISSIONS.filter((mission) => mission.period === "daily" && !mission.guild).every((mission) => mission.rewards.fragments === 10)).toBe(true);
    expect(MISSIONS.filter((mission) => mission.period === "weekly" && !mission.guild).every((mission) => mission.rewards.fragments === 30)).toBe(true);
    expect(MISSIONS.every((mission) => missionFragmentHero(mission).id.length > 0)).toBe(true);
  });

  it("requires twenty upgrades for the weekly upgrade reward", () => {
    const mission = MISSIONS.find((item) => item.id === "weekly-upgrades")!;
    expect(mission.target).toBe(20);
    expect(mission.rewards.diamonds).toBe(220);
  });
});
