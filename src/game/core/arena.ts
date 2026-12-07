import type { BattleResult } from "./battle";
import type { HeroDef } from "@/game/heroes/types";
import { VIP_MAX_LEVEL, clampVipLevel, vipArenaDailyLimit, vipArenaPurchaseLimit } from "./vip";
import {
  ARENA_DEFAULT_ELO_K,
  ARENA_DEFAULT_MAX_REPEAT_DAILY,
  ARENA_DEFAULT_MIN_SEASON_BATTLES,
  ARENA_DEFAULT_RESET_RATIO,
  ARENA_DEFAULT_SEASON_DAYS,
  ARENA_LEAGUES,
  arenaEloDelta,
  resolveArenaLeague,
  type ArenaDivision,
  type ArenaLeagueDef,
  type ArenaLeagueId,
  type ArenaPromotionReward,
  type ArenaSeasonInfo,
  type ArenaSeasonResult,
  type ArenaSupremeTitleKey,
} from "./arenaLeagues";

export const ARENA_WIN_GOLD = 20_000;
export const ARENA_LOSS_GOLD = 2_000;
export const ARENA_REPEAT_OPPONENT_CAP = ARENA_DEFAULT_MAX_REPEAT_DAILY;
export const ARENA_PURCHASE_COSTS = [50, 75, 100, 150, 200, 250, 300, 400, 500, 600] as const;

export interface ArenaAttemptStatus {
  vip: number;
  dailyLimit: number;
  usedAttempts: number;
  extraPurchased: number;
  available: number;
  maxPurchases: number;
  purchasesRemaining: number;
  nextPurchaseCost: number | null;
  serverNow: string;
  resetsAt: string;
}

export interface ArenaPlayer {
  id: number;
  name: string;
  rating: number;
  rank: number;
  wins: number;
  losses: number;
  defensePower: number;
  avatarHero: string;
  defense: HeroDef[];
  vip?: number;
  leagueId: ArenaLeagueId;
  division: ArenaDivision | null;
  supremeRank?: number | null;
  activeTitle?: ArenaSupremeTitleKey | null;
  highestLeague?: ArenaLeagueId;
  highestRating?: number;
  seasonHighestLeague?: ArenaLeagueId;
  seasonBattles?: number;
  repeatBattlesToday?: number;
}

export interface ArenaHistoryEntry {
  id: string;
  opponentId: number;
  opponentName: string;
  opponentAvatarHero?: string;
  attacking: boolean;
  win: boolean;
  ratingDelta: number;
  ratingAfter: number;
  at: string;
}

export interface ArenaView {
  me: ArenaPlayer;
  opponents: ArenaPlayer[];
  ranking: ArenaPlayer[];
  supremeRanking: ArenaPlayer[];
  history: ArenaHistoryEntry[];
  season: ArenaSeasonInfo;
  leagues: ArenaLeagueDef[];
  claimedPromotions: ArenaLeagueId[];
  seasonHistory: ArenaSeasonResult[];
  pendingSeasonReward: ArenaSeasonResult | null;
  attempts: ArenaAttemptStatus;
}

export interface ArenaBattlePayload {
  allies: HeroDef[];
  enemies: HeroDef[];
  seed: number;
  result: BattleResult;
  win: boolean;
  ratingDelta: number;
  gold: number;
  /** Honor Points credited by the cloud for this battle (0 when capped or not eligible). */
  honor?: number;
  /** True when the attacker reached the daily repeat-opponent rating cap. */
  repeatCapped?: boolean;
  leagueBefore?: ArenaLeagueId;
  leagueAfter?: ArenaLeagueId;
  divisionBefore?: ArenaDivision | null;
  divisionAfter?: ArenaDivision | null;
  promoted?: boolean;
  demoted?: boolean;
  promotionReward?: ArenaPromotionReward | null;
}

export function arenaDailyAttemptLimit(vip: number): number {
  return vipArenaDailyLimit(vip);
}

export function arenaDailyPurchaseLimit(vip: number): number {
  return vipArenaPurchaseLimit(vip);
}

/** 1-indexed progressive daily purchase cost in gems (resets daily at 00:00 UTC). */
export function arenaAttemptPurchaseCost(purchaseIndex: number): number | null {
  if (!Number.isInteger(purchaseIndex) || purchaseIndex < 1 || purchaseIndex > ARENA_PURCHASE_COSTS.length) {
    return null;
  }
  return ARENA_PURCHASE_COSTS[purchaseIndex - 1] ?? null;
}

/**
 * Remaining attempts today: VIP upgrades add only the new limit difference without restoring used attempts.
 */
export function arenaAvailableAttempts(vip: number, usedAttempts: number, extraPurchased: number): number {
  const used = Math.max(0, Math.floor(Number.isFinite(usedAttempts) ? usedAttempts : 0));
  const extra = Math.max(0, Math.floor(Number.isFinite(extraPurchased) ? extraPurchased : 0));
  return Math.max(0, arenaDailyAttemptLimit(vip) + extra - used);
}

export function nextArenaUtcReset(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0));
}

export function arenaAttemptStatusPreview(
  vip: number,
  usedAttempts = 0,
  extraPurchased = 0,
  now: Date = new Date(),
): ArenaAttemptStatus {
  const safeVip = clampVipLevel(vip);
  const used = Math.max(0, Math.floor(usedAttempts));
  const extra = Math.max(0, Math.floor(extraPurchased));
  const dailyLimit = arenaDailyAttemptLimit(safeVip);
  const maxPurchases = arenaDailyPurchaseLimit(safeVip);
  const purchasesRemaining = Math.max(0, maxPurchases - extra);
  return {
    vip: safeVip,
    dailyLimit,
    usedAttempts: used,
    extraPurchased: extra,
    available: Math.max(0, dailyLimit + extra - used),
    maxPurchases,
    purchasesRemaining,
    nextPurchaseCost: purchasesRemaining > 0 ? arenaAttemptPurchaseCost(extra + 1) : null,
    serverNow: now.toISOString(),
    resetsAt: nextArenaUtcReset(now).toISOString(),
  };
}

export function arenaNextVipAttemptBenefit(vip: number) {
  const curVip = clampVipLevel(vip);
  if (curVip >= VIP_MAX_LEVEL) return null;
  const nextVip = curVip + 1;
  const curDaily = arenaDailyAttemptLimit(curVip);
  const nextDaily = arenaDailyAttemptLimit(nextVip);
  const curBuy = arenaDailyPurchaseLimit(curVip);
  const nextBuy = arenaDailyPurchaseLimit(nextVip);
  return {
    nextVip,
    dailyLimit: nextDaily,
    dailyDiff: Math.max(0, nextDaily - curDaily),
    maxPurchases: nextBuy,
    purchaseDiff: Math.max(0, nextBuy - curBuy),
  };
}

/** Competitive Elo rating delta (default K = 32) with repeat-opponent anti-farming; never VIP-multiplied. */
export function arenaRatingDelta(
  attackerRating: number,
  defenderRating: number,
  win: boolean,
  sameOpponentToday = 0,
  eloK = ARENA_DEFAULT_ELO_K,
): number {
  if (sameOpponentToday >= ARENA_REPEAT_OPPONENT_CAP) return 0;
  return arenaEloDelta(attackerRating, defenderRating, win, eloK);
}

export const arenaReward = (
  win: boolean,
  attackerRating = 0,
  defenderRating = 0,
  sameOpponentToday = 0,
  eloK = ARENA_DEFAULT_ELO_K,
) => ({
  points: arenaRatingDelta(attackerRating, defenderRating, win, sameOpponentToday, eloK),
  gold: win ? ARENA_WIN_GOLD : ARENA_LOSS_GOLD,
});

export const arenaLeague = (rating: number, supremeRank?: number | null): ArenaLeagueId =>
  resolveArenaLeague(rating, { supremeRank: supremeRank ?? null }).league.id;

export const arenaWinRate = (wins: number, losses: number) => {
  const total = Math.max(0, wins) + Math.max(0, losses);
  return total ? Math.round((Math.max(0, wins) / total) * 100) : 0;
};

/** Unique, registered hero ids are checked again against the server catalog. */
export function normalizeArenaTeam(ids: string[], validIds: ReadonlySet<string>): string[] {
  return [...new Set(ids)].filter((id) => validIds.has(id)).slice(0, 5);
}

/** Fallback Season 1 preview (15 days) when offline outside Telegram; live seasons come from Cloud. */
export function arenaSeason(now: Date): ArenaSeasonInfo {
  const start = Date.UTC(2026, 11, 7, 2, 35, 0);
  const length = ARENA_DEFAULT_SEASON_DAYS * 86_400_000;
  const index = Math.max(0, Math.floor((now.getTime() - start) / length));
  const seasonStart = start + index * length;
  return {
    id: `preview-s${index + 1}`,
    seasonNumber: index + 1,
    name: `Temporada ${index + 1}`,
    startedAt: new Date(seasonStart).toISOString(),
    endsAt: new Date(seasonStart + length).toISOString(),
    durationDays: ARENA_DEFAULT_SEASON_DAYS,
    resetRatio: ARENA_DEFAULT_RESET_RATIO,
    status: "active",
    minBattles: ARENA_DEFAULT_MIN_SEASON_BATTLES,
    eloK: ARENA_DEFAULT_ELO_K,
    maxRepeatDaily: ARENA_DEFAULT_MAX_REPEAT_DAILY,
  };
}

export { ARENA_LEAGUES };
