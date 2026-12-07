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
import {
  ARENA_LEAGUES,
  arenaEloDelta,
  arenaSeasonResetRating,
  resolveArenaLeague,
  selectArenaOpponents,
  supremeTitleForRank,
} from "./arenaLeagues";
import { arenaTeamFromSave } from "./arenaHero";

const valid = new Set(["asta", "yuno", "yami"]);

 describe("Arena online rules", () => {
  it("awards Elo K=32 (+16 on equal rating) and 20,000 gold for a win", () => {
    expect(arenaReward(true, 1000, 1000)).toEqual({ points: 16, gold: 20_000 });
  });

  it("removes Elo K=32 (-16 on equal rating) and awards 2,000 gold for a loss", () => {
    expect(arenaReward(false, 1000, 1000)).toEqual({ points: -16, gold: 2_000 });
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

  it("derives all 12 leagues, divisions III->II->I, and 15-day Season 1 deterministically", () => {
    expect(ARENA_LEAGUES).toHaveLength(12);
    expect(arenaLeague(0)).toBe("iron");
    expect(arenaLeague(500)).toBe("bronze");
    expect(arenaLeague(1000)).toBe("silver");
    expect(arenaLeague(1500)).toBe("gold");
    expect(arenaLeague(2000)).toBe("platinum");
    expect(arenaLeague(3000)).toBe("emerald");
    expect(arenaLeague(4000)).toBe("diamond");
    expect(arenaLeague(5000)).toBe("master");
    expect(arenaLeague(6500)).toBe("grandmaster");
    expect(arenaLeague(8000)).toBe("legendary");
    expect(arenaLeague(10000)).toBe("divine");
    expect(arenaLeague(10000, 1)).toBe("supreme");
    expect(arenaLeague(10000, 50)).toBe("supreme");
    expect(arenaLeague(10000, 51)).toBe("divine");

    expect(resolveArenaLeague(0).division).toBe("III");
    expect(resolveArenaLeague(200).division).toBe("II");
    expect(resolveArenaLeague(400).division).toBe("I");
    expect(resolveArenaLeague(10000).division).toBeNull();
    expect(resolveArenaLeague(10500, { supremeRank: 1 }).division).toBeNull();

    const season = arenaSeason(new Date("2026-12-08T00:00:00Z"));
    expect(season.seasonNumber).toBe(1);
    expect(season.durationDays).toBe(15);
    expect(season.name).toBe("Temporada 1");
    expect(season.endsAt).toBe("2026-12-22T02:35:00.000Z");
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

  it("computes real Elo K=32 deltas and enforces the 2/day repeat-opponent cap", () => {
    // Beating a stronger opponent yields more; beating a weaker opponent yields less
    expect(arenaEloDelta(1000, 1400, true, 32)).toBe(29);
    expect(arenaEloDelta(1400, 1000, true, 32)).toBe(3);
    // Losing to a stronger opponent costs less; losing to a weaker opponent costs more
    expect(arenaEloDelta(1000, 1400, false, 32)).toBe(-3);
    expect(arenaEloDelta(1400, 1000, false, 32)).toBe(-29);
    // Equal opponents => +16 / -16
    expect(arenaRatingDelta(1000, 1000, true, 0)).toBe(16);
    expect(arenaRatingDelta(1000, 1000, true, 1)).toBe(16);
    expect(arenaRatingDelta(1000, 1000, true, 2)).toBe(0);
    expect(arenaRatingDelta(1000, 1000, false, 2)).toBe(0);
  });

  it("enforces exact first-promotion & season rewards, 50% partial reset, and Top 50 Supreme titles", () => {
    expect(ARENA_LEAGUES.find((l) => l.id === "bronze")?.promoGold).toBe(10_000);
    expect(ARENA_LEAGUES.find((l) => l.id === "silver")?.promoGold).toBe(20_000);
    expect(ARENA_LEAGUES.find((l) => l.id === "gold")).toMatchObject({ promoGold: 30_000, promoHonor: 250, seasonGold: 50_000, seasonHonor: 750 });
    expect(ARENA_LEAGUES.find((l) => l.id === "divine")).toMatchObject({ promoGold: 350_000, promoHonor: 2_500, seasonGold: 500_000, seasonHonor: 4_000 });
    expect(ARENA_LEAGUES.find((l) => l.id === "supreme")).toMatchObject({ promoGold: 500_000, promoHonor: 3_000, seasonGold: 750_000, seasonHonor: 5_000 });
    expect(arenaSeasonResetRating(1001, 0.5)).toBe(500);
    expect(arenaSeasonResetRating(0, 0.5)).toBe(0);
    expect(supremeTitleForRank(1)).toBe("emperor");
    expect(supremeTitleForRank(2)).toBe("sovereign");
    expect(supremeTitleForRank(3)).toBe("guardian");
    expect(supremeTitleForRank(10)).toBe("champion");
    expect(supremeTitleForRank(50)).toBe("elite");
    expect(supremeTitleForRank(51)).toBeNull();
  });

  it("matchmaking excludes self, repeat-capped opponents, and protects Iron/Bronze beginners", () => {
    const me = { id: 1, rating: 4200, defensePower: 50_000 };
    const candidates = [
      { id: 1, rating: 4200, defensePower: 50_000 }, // self
      { id: 2, rating: 100, defensePower: 5_000 },   // Iron beginner
      { id: 3, rating: 4100, defensePower: 48_000 }, // fair match
      { id: 4, rating: 4350, defensePower: 52_000 }, // fair match
      { id: 5, rating: 3800, defensePower: 45_000 }, // fair match
      { id: 6, rating: 4220, defensePower: 49_000 }, // repeat-capped
    ];
    const repeats = new Map<number, number>([[6, 2]]);
    const picked = selectArenaOpponents(me, candidates, repeats, 2);
    expect(picked.map((p) => p.id)).toEqual([3, 4, 5]);
  });
});
