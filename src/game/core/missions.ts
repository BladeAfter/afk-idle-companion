import { isSummonEligibleHero } from "./summonPool";
import { ALL_HEROES, type HeroDef } from "@/game/heroes";

export type MissionPeriod = "daily" | "weekly";
export type MissionMetric = "stagesWon" | "upgrades" | "summons" | "idleClaims" | "guildWarWins" | "guildWars" | "guildBossHits" | "guildBossDamage";
export type MissionStats = Record<string, Partial<Record<MissionMetric, number>>>;

export interface MissionDef {
  id: string;
  period: MissionPeriod;
  title: string;
  metric: MissionMetric;
  target: number;
  rewards: { gold: number; diamonds: number; exp: number; fragments: number; gear?: string };
  guild?: boolean;
}

export const MISSIONS: MissionDef[] = [
  { id: "daily-stages", period: "daily", title: "Vencer 3 fases da Campanha", metric: "stagesWon", target: 3, rewards: { gold: 30_000, diamonds: 60, exp: 300, fragments: 10 } },
  { id: "daily-upgrades", period: "daily", title: "Evoluir heróis 5 vezes", metric: "upgrades", target: 5, rewards: { gold: 25_000, diamonds: 40, exp: 200, fragments: 10 } },
  { id: "daily-idle", period: "daily", title: "Coletar recompensas AFK 2 vezes", metric: "idleClaims", target: 2, rewards: { gold: 20_000, diamonds: 30, exp: 150, fragments: 10 } },
  { id: "weekly-stages", period: "weekly", title: "Vencer 15 fases da Campanha", metric: "stagesWon", target: 15, rewards: { gold: 150_000, diamonds: 300, exp: 1_500, fragments: 30 } },
  { id: "weekly-upgrades", period: "weekly", title: "Evoluir heróis 20 vezes", metric: "upgrades", target: 20, rewards: { gold: 120_000, diamonds: 220, exp: 1_200, fragments: 30 } },
  { id: "weekly-summons", period: "weekly", title: "Invocar heróis 5 vezes", metric: "summons", target: 5, rewards: { gold: 100_000, diamonds: 250, exp: 1_000, fragments: 30 } },
  // Guild missions (shown only in the Guild screen)
  { id: "guild-boss-hits", guild: true, period: "daily", title: "Atacar o Chefe da Guilda 3 vezes", metric: "guildBossHits", target: 3, rewards: { gold: 50_000, diamonds: 80, exp: 0, fragments: 0, gear: "boots-sr-1" } },
  { id: "guild-wars", guild: true, period: "daily", title: "Lutar 3 Guerras de Guilda", metric: "guildWars", target: 3, rewards: { gold: 40_000, diamonds: 60, exp: 0, fragments: 0 } },
  { id: "guild-war-wins", guild: true, period: "daily", title: "Vencer 2 Guerras de Guilda", metric: "guildWarWins", target: 2, rewards: { gold: 60_000, diamonds: 100, exp: 0, fragments: 0, gear: "armor-sr-1" } },
  { id: "guild-boss-dmg", guild: true, period: "weekly", title: "Causar 5M de dano no Chefe", metric: "guildBossDamage", target: 5_000_000, rewards: { gold: 200_000, diamonds: 400, exp: 0, fragments: 0, gear: "sword-ssr-1" } },
  { id: "guild-war-wins-w", guild: true, period: "weekly", title: "Vencer 10 Guerras de Guilda", metric: "guildWarWins", target: 10, rewards: { gold: 250_000, diamonds: 500, exp: 0, fragments: 0, gear: "staff-ur-1" } },
  { id: "guild-boss-hits-w", guild: true, period: "weekly", title: "Atacar o Chefe 15 vezes", metric: "guildBossHits", target: 15, rewards: { gold: 150_000, diamonds: 300, exp: 0, fragments: 0, gear: "amulet-ssr-1" } },
];

export function missionPeriodKey(period: MissionPeriod, date = new Date()): string {
  const day = date.toISOString().slice(0, 10);
  if (period === "daily") return `daily:${day}`;
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `weekly:${utc.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function addMissionProgress(stats: MissionStats, metric: MissionMetric, amount = 1, date = new Date()): MissionStats {
  const next = { ...stats };
  for (const period of ["daily", "weekly"] as const) {
    const key = missionPeriodKey(period, date);
    const current = next[key] ?? {};
    next[key] = { ...current, [metric]: (current[metric] ?? 0) + amount };
  }
  return next;
}

export function missionProgress(mission: MissionDef, stats: MissionStats, date = new Date()): number {
  return stats[missionPeriodKey(mission.period, date)]?.[mission.metric] ?? 0;
}

export const missionClaimId = (mission: MissionDef, date = new Date()) => `${missionPeriodKey(mission.period, date)}:${mission.id}`;
export function missionFragmentHero(mission: MissionDef): HeroDef {
  const hash = [...mission.id].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  const pool = ALL_HEROES.filter(isSummonEligibleHero);
  return pool[hash % pool.length]!;
}
