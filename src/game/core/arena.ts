import type { BattleResult } from "./battle";
import type { HeroDef } from "@/game/heroes/types";

export const ARENA_WIN_POINTS = 25;
export const ARENA_LOSS_POINTS = -15;
export const ARENA_WIN_GOLD = 20_000;
export const ARENA_LOSS_GOLD = 2_000;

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
}

export const arenaReward = (win: boolean) => ({
  points: win ? ARENA_WIN_POINTS : ARENA_LOSS_POINTS,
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
