import { describe, expect, it } from "vitest";
import {
  ARENA_PURCHASE_COSTS,
  arenaAttemptPurchaseCost,
  arenaAttemptStatusPreview,
  arenaAvailableAttempts,
  arenaDailyAttemptLimit,
  arenaDailyPurchaseLimit,
  arenaLeague,
  arenaNextVipAttemptBenefit,
  arenaRatingDelta,
  arenaReward,
  arenaSeason,
  arenaWinRate,
  nextArenaUtcReset,
  normalizeArenaTeam,
} from "./arena";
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

  it("enforces the exact VIP 0-15 daily Arena attempt table", () => {
    const expected = [5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 11, 12, 13, 14, 15, 20];
    expect(expected.map((_, vip) => arenaDailyAttemptLimit(vip))).toEqual(expected);
  });

  it("enforces the exact VIP 0-15 daily extra purchase limit table", () => {
    const expected = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10];
    expect(expected.map((_, vip) => arenaDailyPurchaseLimit(vip))).toEqual(expected);
  });

  it("applies the exact progressive daily gem cost table and rejects out-of-range indices", () => {
    expect(ARENA_PURCHASE_COSTS).toEqual([50, 75, 100, 150, 200, 250, 300, 400, 500, 600]);
    expect(ARENA_PURCHASE_COSTS.map((_, idx) => arenaAttemptPurchaseCost(idx + 1))).toEqual([...ARENA_PURCHASE_COSTS]);
    expect(arenaAttemptPurchaseCost(0)).toBeNull();
    expect(arenaAttemptPurchaseCost(11)).toBeNull();
  });

  it("grants only the VIP limit difference on upgrade without restoring used attempts", () => {
    // VIP 0 (limit 5), 3 used => 2 available; upgrade to VIP 3 (limit 7) => +2 diff => 4 available
    expect(arenaAvailableAttempts(0, 3, 0)).toBe(2);
    expect(arenaAvailableAttempts(3, 3, 0)).toBe(4);
    // VIP 0 exhausted (5 used + 1 bought & used = 6 used) => 0 available; upgrade to VIP 1 (limit 6) => +1 diff => 1 available
    expect(arenaAvailableAttempts(0, 6, 1)).toBe(0);
    expect(arenaAvailableAttempts(1, 6, 1)).toBe(1);
  });

  it("computes the next 00:00 UTC reset and preview status accurately", () => {
    const now = new Date("2026-12-07T15:30:00.000Z");
    expect(nextArenaUtcReset(now).toISOString()).toBe("2026-12-08T00:00:00.000Z");
    const status = arenaAttemptStatusPreview(2, 4, 1, now);
    expect(status.dailyLimit).toBe(6);
    expect(status.available).toBe(3);
    expect(status.maxPurchases).toBe(3);
    expect(status.purchasesRemaining).toBe(2);
    expect(status.nextPurchaseCost).toBe(75);
    expect(status.resetsAt).toBe("2026-12-08T00:00:00.000Z");
  });

  it("reports next VIP Arena attempt benefits up to VIP 15", () => {
    expect(arenaNextVipAttemptBenefit(0)).toEqual({ nextVip: 1, dailyLimit: 6, dailyDiff: 1, maxPurchases: 2, purchaseDiff: 0 });
    expect(arenaNextVipAttemptBenefit(1)).toEqual({ nextVip: 2, dailyLimit: 6, dailyDiff: 0, maxPurchases: 3, purchaseDiff: 1 });
    expect(arenaNextVipAttemptBenefit(14)).toEqual({ nextVip: 15, dailyLimit: 20, dailyDiff: 5, maxPurchases: 10, purchaseDiff: 1 });
    expect(arenaNextVipAttemptBenefit(15)).toBeNull();
  });

  it("scales rating delta by rank difference and caps repeated daily wins vs same opponent", () => {
    expect(arenaRatingDelta(1000, 1300, true, 0)).toBe(35);
    expect(arenaRatingDelta(1300, 1000, true, 0)).toBe(15);
    expect(arenaRatingDelta(1000, 1300, false, 0)).toBe(-5);
    expect(arenaRatingDelta(1300, 1000, false, 0)).toBe(-25);
    // Repeat opponent protection: 1st win = 25, 2nd win = 12, 3rd+ win = 0
    expect(arenaRatingDelta(1000, 1000, true, 0)).toBe(25);
    expect(arenaRatingDelta(1000, 1000, true, 1)).toBe(12);
    expect(arenaRatingDelta(1000, 1000, true, 2)).toBe(0);
    expect(arenaRatingDelta(1000, 1000, true, 5)).toBe(0);
    // Defeats still lose points even on repeat battles
    expect(arenaRatingDelta(1000, 1000, false, 2)).toBe(-15);
  });
});
