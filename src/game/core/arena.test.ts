import { describe, expect, it } from "vitest";
import { arenaLeague, arenaReward, arenaSeason, arenaWinRate, normalizeArenaTeam } from "./arena";
import { arenaTeamFromSave } from "./arenaHero";

const valid = new Set(["asta", "yuno", "yami"]);

 describe("Arena online rules", () => {
  it("awards exactly 25 points and 20,000 gold for a win", () => {
    expect(arenaReward(true)).toEqual({ points: 25, gold: 20_000 });
  });

  it("removes exactly 15 points and awards 2,000 gold for a loss", () => {
    expect(arenaReward(false)).toEqual({ points: -15, gold: 2_000 });
  });

  it("accepts at most five unique registered heroes", () => {
    expect(normalizeArenaTeam(["asta", "asta", "unknown", "yuno", "yami"], valid)).toEqual(["asta", "yuno", "yami"]);
  });

  it("rebuilds a real hero team from saved levels, not arbitrary client stats", () => {
    const team = arenaTeamFromSave(["bc-asta"], { heroLevels: { "bc-asta": 10 }, starAscend: {}, gearOn: {} });
    expect(team).toHaveLength(1);
    expect(team[0]?.level).toBe(10);
    expect(team[0]?.attack).toBeGreaterThan(0);
  });

  it("calculates win rate without dividing by zero", () => {
    expect(arenaWinRate(0, 0)).toBe(0);
    expect(arenaWinRate(3, 1)).toBe(75);
  });

  it("derives league and a fourteen-day season end deterministically", () => {
    expect(arenaLeague(1000)).toBe("Prata");
    const season = arenaSeason(new Date("2026-01-06T00:00:00Z"));
    expect(season.name).toBe("Temporada 1");
    expect(season.endsAt).toBe("2026-01-19T00:00:00.000Z");
  });
});
