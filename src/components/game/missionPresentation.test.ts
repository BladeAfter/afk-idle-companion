import { describe, expect, it, vi } from "vitest";
import { availableMissionIds, collectMissionIds, missionCountdown, missionResetAt } from "./missionPresentation";

describe("mission presentation uses real existing periods and rewards", () => {
  it("counts down to the existing daily UTC midnight", () => {
    const now = new Date("2026-12-05T18:30:00Z");
    expect(missionResetAt("daily", now).toISOString()).toBe("2026-12-06T00:00:00.000Z");
    expect(missionCountdown("daily", now)).toBe("05:30:00");
  });
  it("weekly renewal follows the existing ISO Monday boundary including year changes", () => {
    expect(missionResetAt("weekly", new Date("2026-12-05T18:30:00Z")).toISOString()).toBe("2026-12-07T00:00:00.000Z");
    expect(missionResetAt("weekly", new Date("2027-01-03T23:59:59Z")).toISOString()).toBe("2027-01-04T00:00:00.000Z");
  });
  it("bulk claim excludes incomplete, already claimed, weekly and guild missions", () => {
    const now = new Date("2026-12-05T18:30:00Z");
    expect(availableMissionIds("daily", { "daily:2026-12-05": { stagesWon: 3, upgrades: 4, idleClaims: 2, guildBossHits: 3 } }, ["daily:2026-12-05:daily-idle"], now)).toEqual(["daily-stages"]);
  });
  it("waits for each existing claim before submitting the next and never adds grants", async () => {
    const events: string[] = [];
    const claim = vi.fn((id: string) => { events.push(id); return true; });
    await collectMissionIds(["daily-stages", "daily-idle"], claim, async () => { events.push("confirmed"); });
    expect(events).toEqual(["daily-stages", "confirmed", "daily-idle", "confirmed"]);
    expect(claim).toHaveBeenCalledTimes(2);
  });
});