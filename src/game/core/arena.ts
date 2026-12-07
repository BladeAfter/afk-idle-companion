import type { BattleResult } from "./battle";
import type { HeroDef } from "@/game/heroes/types";
import { VIP_MAX_LEVEL, clampVipLevel, vipArenaDailyLimit, vipArenaPurchaseLimit } from "./vip";

export const ARENA_WIN_POINTS = 25;
export const ARENA_LOSS_POINTS = -15;
export const ARENA_WIN_GOLD = 20_000;
export const ARENA_LOSS_GOLD = 2_000;
export const ARENA_REPEAT_OPPONENT_CAP = 2;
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
  history: ArenaHistoryEntry[];
  season: { name: string; endsAt: string };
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

/** Rating delta scaled by opponent rating difference with repeat-opponent anti-farming; never VIP-multiplied. */
export function arenaRatingDelta(
  attackerRating: number,
  defenderRating: number,
  win: boolean,
  sameOpponentToday = 0,
): number {
  const diff = Math.floor(defenderRating) - Math.floor(attackerRating);
  const shift = Math.min(15, Math.max(-15, Math.trunc(diff / 30)));
  if (win) {
    if (sameOpponentToday >= ARENA_REPEAT_OPPONENT_CAP) return 0;
    const base = Math.max(8, ARENA_WIN_POINTS + shift);
    if (sameOpponentToday === 1) return Math.max(1, Math.trunc(base / 2));
    return base;
  }
  return Math.min(-5, Math.max(-30, ARENA_LOSS_POINTS + shift));
}

export const arenaReward = (
  win: boolean,
  attackerRating = 1000,
  defenderRating = 1000,
  sameOpponentToday = 0,
) => ({
  points: arenaRatingDelta(attackerRating, defenderRating, win, sameOpponentToday),
  gold: win ? ARENA_WIN_GOLD : ARENA_LOSS_GOLD,
});

export const arenaLeague = (rating: number) => {
  if (rating >= 2600) return "Lenda";
  if (rating >= 2200) return "Mestre";
  if (rating >= 1800) return "Diamante";
  if (rating >= 1500) return "Platina";
  if (rating >= 1200) return "Ouro";
  if (rating >= 1000) return "Prata";
  return "Bronze";
};

export const arenaWinRate = (wins: number, losses: number) => {
  const total = Math.max(0, wins) + Math.max(0, losses);
  return total ? Math.round((Math.max(0, wins) / total) * 100) : 0;
};

/** Unique, registered hero ids are checked again against the server catalog. */
export function normalizeArenaTeam(ids: string[], validIds: ReadonlySet<string>): string[] {
  return [...new Set(ids)].filter((id) => validIds.has(id)).slice(0, 5);
}

/** Fourteen-day competitive seasons; no resources are reset by this display helper. */
export function arenaSeason(now: Date) {
  const start = Date.UTC(2026, 0, 5);
  const length = 14 * 86_400_000;
  const index = Math.max(0, Math.floor((now.getTime() - start) / length));
  const seasonStart = start + index * length;
  const endsAt = new Date(seasonStart + length).toISOString();
  return { name: `Temporada ${index + 1}`, endsAt };
}
