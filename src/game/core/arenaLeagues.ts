export type ArenaLeagueId =
  | "iron" | "bronze" | "silver" | "gold" | "platinum" | "emerald"
  | "diamond" | "master" | "grandmaster" | "legendary" | "divine" | "supreme";

export type ArenaDivision = "III" | "II" | "I";
export type ArenaSupremeTitleKey = "emperor" | "sovereign" | "guardian" | "champion" | "elite" | "supreme_pioneer";

export interface ArenaLeagueDef {
  id: ArenaLeagueId;
  order: number;
  minRating: number;
  maxRating: number | null;
  hasDivisions: boolean;
  promoGold: number;
  promoHonor: number;
  seasonGold: number;
  seasonHonor: number;
  promoTitle: ArenaSupremeTitleKey | null;
}

export const ARENA_DEFAULT_ELO_K = 32;
export const ARENA_DEFAULT_SEASON_DAYS = 15;
export const ARENA_DEFAULT_RESET_RATIO = 0.5;
export const ARENA_DEFAULT_MIN_SEASON_BATTLES = 20;
export const ARENA_DEFAULT_MAX_REPEAT_DAILY = 2;
export const ARENA_SUPREME_TOP_LIMIT = 50;

export const ARENA_LEAGUES: readonly ArenaLeagueDef[] = [
  { id: "iron", order: 0, minRating: 0, maxRating: 499, hasDivisions: true, promoGold: 0, promoHonor: 0, seasonGold: 5_000, seasonHonor: 100, promoTitle: null },
  { id: "bronze", order: 1, minRating: 500, maxRating: 999, hasDivisions: true, promoGold: 10_000, promoHonor: 0, seasonGold: 15_000, seasonHonor: 250, promoTitle: null },
  { id: "silver", order: 2, minRating: 1_000, maxRating: 1_499, hasDivisions: true, promoGold: 20_000, promoHonor: 0, seasonGold: 25_000, seasonHonor: 500, promoTitle: null },
  { id: "gold", order: 3, minRating: 1_500, maxRating: 1_999, hasDivisions: true, promoGold: 30_000, promoHonor: 250, seasonGold: 50_000, seasonHonor: 750, promoTitle: null },
  { id: "platinum", order: 4, minRating: 2_000, maxRating: 2_999, hasDivisions: true, promoGold: 50_000, promoHonor: 500, seasonGold: 75_000, seasonHonor: 1_000, promoTitle: null },
  { id: "emerald", order: 5, minRating: 3_000, maxRating: 3_999, hasDivisions: true, promoGold: 75_000, promoHonor: 750, seasonGold: 100_000, seasonHonor: 1_250, promoTitle: null },
  { id: "diamond", order: 6, minRating: 4_000, maxRating: 4_999, hasDivisions: true, promoGold: 100_000, promoHonor: 1_000, seasonGold: 150_000, seasonHonor: 1_500, promoTitle: null },
  { id: "master", order: 7, minRating: 5_000, maxRating: 6_499, hasDivisions: true, promoGold: 150_000, promoHonor: 1_250, seasonGold: 200_000, seasonHonor: 2_000, promoTitle: null },
  { id: "grandmaster", order: 8, minRating: 6_500, maxRating: 7_999, hasDivisions: true, promoGold: 200_000, promoHonor: 1_500, seasonGold: 300_000, seasonHonor: 2_500, promoTitle: null },
  { id: "legendary", order: 9, minRating: 8_000, maxRating: 9_999, hasDivisions: true, promoGold: 250_000, promoHonor: 2_000, seasonGold: 400_000, seasonHonor: 3_000, promoTitle: null },
  { id: "divine", order: 10, minRating: 10_000, maxRating: null, hasDivisions: false, promoGold: 350_000, promoHonor: 2_500, seasonGold: 500_000, seasonHonor: 4_000, promoTitle: null },
  { id: "supreme", order: 11, minRating: 10_000, maxRating: null, hasDivisions: false, promoGold: 500_000, promoHonor: 3_000, seasonGold: 750_000, seasonHonor: 5_000, promoTitle: "supreme_pioneer" },
] as const;

export interface ArenaLeagueResolution {
  league: ArenaLeagueDef;
  division: ArenaDivision | null;
  tierStart: number;
  nextThreshold: number | null;
  pointsToNext: number;
  progressPct: number;
  supremeRank: number | null;
  titleKey: ArenaSupremeTitleKey | null;
}

export interface ArenaSeasonInfo {
  id: string;
  seasonNumber: number;
  name: string;
  startedAt: string;
  endsAt: string;
  durationDays: number;
  resetRatio: number;
  status: "active" | "finalized";
  minBattles: number;
  eloK: number;
  maxRepeatDaily: number;
}

export interface ArenaSeasonResult {
  id: string;
  seasonId: string;
  seasonNumber: number;
  finalRank: number;
  finalRating: number;
  finalLeague: ArenaLeagueId;
  finalDivision: ArenaDivision | null;
  battlesPlayed: number;
  wins: number;
  losses: number;
  supremeRank: number | null;
  titleKey: ArenaSupremeTitleKey | null;
  rewardGold: number;
  rewardHonor: number;
  eligible: boolean;
  claimedAt: string | null;
}

export interface ArenaPromotionReward {
  leagueId: ArenaLeagueId;
  gold: number;
  honor: number;
  titleKey: ArenaSupremeTitleKey | null;
}

export interface ArenaLeagueConfig {
  elo_k: number;
  season_duration_days: number;
  season_reset_ratio: number;
  min_season_battles: number;
  max_repeat_opponent_daily: number;
  supreme_top_limit: number;
  leagues: ArenaLeagueDef[];
}

export function arenaLeagueById(id: string, leagues: readonly ArenaLeagueDef[] = ARENA_LEAGUES): ArenaLeagueDef {
  return leagues.find((l) => l.id === id) ?? leagues[0]!;
}

export function supremeTitleForRank(rank: number | null | undefined): ArenaSupremeTitleKey | null {
  if (!rank || rank < 1) return null;
  if (rank === 1) return "emperor";
  if (rank === 2) return "sovereign";
  if (rank === 3) return "guardian";
  if (rank <= 10) return "champion";
  if (rank <= ARENA_SUPREME_TOP_LIMIT) return "elite";
  return null;
}

export function resolveArenaLeague(
  rawRating: number,
  options?: { supremeRank?: number | null; leagues?: readonly ArenaLeagueDef[] },
): ArenaLeagueResolution {
  const leagues = options?.leagues?.length ? options.leagues : ARENA_LEAGUES;
  const rating = Math.max(0, Math.floor(Number.isFinite(rawRating) ? rawRating : 0));
  const divine = leagues.find((l) => l.id === "divine") ?? ARENA_LEAGUES[10]!;
  const supreme = leagues.find((l) => l.id === "supreme") ?? ARENA_LEAGUES[11]!;
  const supremeRank = options?.supremeRank && options.supremeRank >= 1 && options.supremeRank <= ARENA_SUPREME_TOP_LIMIT
    ? options.supremeRank
    : null;

  if (rating >= divine.minRating && supremeRank !== null) {
    return {
      league: supreme,
      division: null,
      tierStart: divine.minRating,
      nextThreshold: null,
      pointsToNext: 0,
      progressPct: 100,
      supremeRank,
      titleKey: supremeTitleForRank(supremeRank),
    };
  }

  let chosen = leagues[0]!;
  for (const tier of leagues) {
    if (tier.id === "supreme") continue;
    if (rating >= tier.minRating) chosen = tier;
  }

  if (!chosen.hasDivisions || chosen.maxRating === null || chosen.maxRating <= chosen.minRating) {
    return {
      league: chosen,
      division: null,
      tierStart: chosen.minRating,
      nextThreshold: null,
      pointsToNext: 0,
      progressPct: 100,
      supremeRank: null,
      titleKey: null,
    };
  }

  const span = chosen.maxRating - chosen.minRating + 1;
  const step = span / 3;
  const div2Start = chosen.minRating + Math.floor(step);
  const div1Start = chosen.minRating + Math.floor(step * 2);
  const nextLeagueStart = chosen.maxRating + 1;

  let division: ArenaDivision;
  let tierStart: number;
  let nextThreshold: number;
  if (rating < div2Start) {
    division = "III";
    tierStart = chosen.minRating;
    nextThreshold = div2Start;
  } else if (rating < div1Start) {
    division = "II";
    tierStart = div2Start;
    nextThreshold = div1Start;
  } else {
    division = "I";
    tierStart = div1Start;
    nextThreshold = nextLeagueStart;
  }

  const denom = Math.max(1, nextThreshold - tierStart);
  const progressPct = Math.min(100, Math.max(0, Math.round(((rating - tierStart) / denom) * 100)));
  return {
    league: chosen,
    division,
    tierStart,
    nextThreshold,
    pointsToNext: Math.max(0, nextThreshold - rating),
    progressPct,
    supremeRank: null,
    titleKey: null,
  };
}

/** Standard Elo delta (default K = 32), never VIP-multiplied. Caller clamps rating >= 0. */
export function arenaEloDelta(
  attackerRating: number,
  defenderRating: number,
  win: boolean,
  k = ARENA_DEFAULT_ELO_K,
): number {
  const safeK = Math.max(4, Math.min(128, Math.floor(k || ARENA_DEFAULT_ELO_K)));
  const expected = 1 / (1 + Math.pow(10, (Math.floor(defenderRating) - Math.floor(attackerRating)) / 400));
  const raw = Math.round(safeK * ((win ? 1 : 0) - expected));
  return win ? Math.max(1, raw) : Math.min(-1, raw);
}

export function arenaSeasonResetRating(rating: number, resetRatio = ARENA_DEFAULT_RESET_RATIO): number {
  const clampedRatio = Math.max(0, Math.min(1, Number.isFinite(resetRatio) ? resetRatio : ARENA_DEFAULT_RESET_RATIO));
  return Math.max(0, Math.floor(Math.max(0, rating) * clampedRatio));
}

export interface MatchCandidate {
  id: number;
  rating: number;
  defensePower: number;
}

/**
 * Real matchmaking: picks up to 3 real players excluding self and daily-capped repeat opponents,
 * preventing high-league farming of Iron/Bronze beginners whenever fair opponents exist.
 */
export function selectArenaOpponents<T extends MatchCandidate>(
  me: MatchCandidate,
  candidates: readonly T[],
  repeatCountsToday: ReadonlyMap<number, number>,
  maxRepeatDaily = ARENA_DEFAULT_MAX_REPEAT_DAILY,
  recentOpponentIds: readonly number[] = [],
  leagues: readonly ArenaLeagueDef[] = ARENA_LEAGUES,
): T[] {
  const myOrder = resolveArenaLeague(me.rating, { leagues }).league.order;
  const recentSet = new Set(recentOpponentIds);
  const eligible = candidates.filter(
    (c) => c.id !== me.id && c.defensePower > 0 && (repeatCountsToday.get(c.id) ?? 0) < maxRepeatDaily,
  );
  if (!eligible.length) return [];

  // Protect beginners (Iron/Bronze) from being farmed by players 2+ leagues higher when other targets exist
  const fairPool = myOrder >= 3
    ? eligible.filter((c) => resolveArenaLeague(c.rating, { leagues }).league.order >= myOrder - 2)
    : eligible;
  const pool = fairPool.length >= 3 ? fairPool : eligible;

  const score = (c: T) => {
    const ratingDiff = Math.abs(c.rating - me.rating);
    const oppOrder = resolveArenaLeague(c.rating, { leagues }).league.order;
    const leagueGap = Math.abs(oppOrder - myOrder) * 180;
    const powerDiff = me.defensePower > 0
      ? Math.min(600, Math.abs(c.defensePower - me.defensePower) / Math.max(1, me.defensePower) * 250)
      : 0;
    const recentPenalty = recentSet.has(c.id) ? 420 : 0;
    const repeatPenalty = (repeatCountsToday.get(c.id) ?? 0) * 320;
    const beginnerGuard = myOrder >= 3 && oppOrder <= 1 ? 1200 : 0;
    return ratingDiff + leagueGap + powerDiff + recentPenalty + repeatPenalty + beginnerGuard;
  };

  const ranked = [...pool].sort((a, b) => score(a) - score(b) || b.rating - a.rating || a.id - b.id);
  return ranked.slice(0, 3);
}