import type { Rarity } from "@/game/heroes/types";
import { effectiveVipLevel } from "./vip";

export const MICRO_DIAMOND = 1_000_000;
export const MINING_MIN_ACCOUNT_DAYS = 7;
export const MINING_MIN_CAMPAIGN_STAGE = 30;
export const MINING_MIN_HERO_LEVEL = 30;
export const MINING_STORAGE_HOURS = 24;
export const MINING_SLOT_UNLOCK_STAGES = [30, 60, 100, 200, 350] as const;

/** Only the six existing rarities are used; no new MR tier is introduced. */
export const MINING_RATES_PER_DAY: Readonly<Record<Rarity, number>> = {
  n: 0,
  r: 0,
  sr: 100,
  ssr: 260,
  ur: 350,
  lr: 460,
};

export const CAMPAIGN_MILESTONE_REWARDS = {
  stage5: 5,
  stage10: 15,
  stage50: 30,
} as const;

export type TempleMiningTheme = "default" | "astral" | "imperial";

export interface MiningSlotEntry {
  slot: number;
  heroId: string;
  rarity: Rarity;
  ratePerDay: number;
  assignedAt: string;
}

export interface MiningHistoryEntry {
  id: string;
  eventType: "assign" | "remove" | "swap" | "collect" | "rarity_sync" | "theme";
  diamondsDelta: number;
  at: string;
}

export interface AdminDiamondConfig {
  mining_enabled: boolean;
  campaign_milestones_enabled: boolean;
  free_diamonds_withdrawable: boolean;
  daily_account_cap: number;
  storage_cap_hours: number;
  min_account_age_days: number;
  min_campaign_stage: number;
  min_hero_level: number;
  slot_unlock_stages: number[];
  campaign_reward_5: number;
  campaign_reward_10: number;
  campaign_reward_50: number;
  rates_per_day: Record<Rarity, number>;
}

export interface AdminEconomyMetrics {
  generated24h: number;
  generated7d: number;
  generated30d: number;
  consumed24h: number;
  consumed7d: number;
  consumed30d: number;
  circulatingTotal: number;
  purchasedTotal: number;
  minedTotal: number;
  campaignTotal: number;
  freeTotal: number;
  withdrawableTotal: number;
  tonExposure: number;
  activeMiners: number;
  productionByRarity: Record<string, number>;
  suspiciousPendingCount: number;
  config: AdminDiamondConfig;
}

export interface AdminSuspiciousFlag {
  id: string;
  telegram_id: number;
  reason: string;
  severity: string;
  status: string;
  created_at: string;
}

export interface DiamondAccountingView {
  purchased: number;
  freeEarned: number;
  mined: number;
  campaign: number;
  withdrawable: number;
  nonWithdrawable: number;
}

export interface MiningStatus {
  enabled: boolean;
  vip: number;
  accountAgeDays: number;
  minAccountAgeDays: number;
  clearedStage: number;
  minCampaignStage: number;
  minHeroLevel: number;
  slotUnlockStages: number[];
  unlockedSlots: number;
  ratesPerDay: Record<Rarity, number>;
  slots: MiningSlotEntry[];
  ratePerDay: number;
  ratePerHour: number;
  uncollectedMicro: number;
  claimableDiamonds: number;
  storageCapMicro: number;
  storageCapHours: number;
  dailyCap: number;
  dailyMinedMicro: number;
  dailyCollected: number;
  totalMined: number;
  weekMined: number;
  secondsToFull: number;
  templeTheme: TempleMiningTheme;
  serverNow: string;
  resetsAt: string;
  accounting: DiamondAccountingView;
  history: MiningHistoryEntry[];
}

export function miningRateForRarity(rarity: Rarity, rates: Readonly<Record<Rarity, number>> = MINING_RATES_PER_DAY): number {
  return Math.max(0, Math.floor(rates[rarity] ?? 0));
}

export function canHeroMine(
  permanentLevel: number,
  rarity: Rarity,
  minLevel = MINING_MIN_HERO_LEVEL,
  rates: Readonly<Record<Rarity, number>> = MINING_RATES_PER_DAY,
): boolean {
  return Math.floor(permanentLevel) >= minLevel && miningRateForRarity(rarity, rates) > 0;
}

export function unlockedMiningSlots(
  clearedStage: number,
  accountAgeDays: number,
  slotStages: readonly number[] = MINING_SLOT_UNLOCK_STAGES,
  minDays = MINING_MIN_ACCOUNT_DAYS,
  minStage = MINING_MIN_CAMPAIGN_STAGE,
): number {
  if (accountAgeDays < minDays || clearedStage < minStage) return 0;
  return slotStages.filter((req) => clearedStage >= req).length;
}

/** Non-cumulative first-clear Campaign diamond milestones (5 / 10 / 50 stages). */
export function campaignMilestoneDiamonds(
  stage: number,
  rewards: { stage5: number; stage10: number; stage50: number } = CAMPAIGN_MILESTONE_REWARDS,
): number {
  const s = Math.floor(stage);
  if (s < 5 || s % 5 !== 0) return 0;
  if (s % 50 === 0) return rewards.stage50;
  if (s % 10 === 0) return rewards.stage10;
  return rewards.stage5;
}

/** Exact integer micro-diamond settlement matching the server RPC without floating-point drift. */
export function settleMiningMicro(params: {
  uncollectedMicro: number;
  ratePerDay: number;
  elapsedSeconds: number;
  storageCapHours?: number;
  dailyCap?: number;
  dailyMinedMicro?: number;
}) {
  const storageHours = params.storageCapHours ?? MINING_STORAGE_HOURS;
  const dailyCap = params.dailyCap ?? 0;
  const dailyMined = Math.max(0, Math.floor(params.dailyMinedMicro ?? 0));
  const current = Math.max(0, Math.floor(params.uncollectedMicro));
  const rate = Math.max(0, Math.floor(params.ratePerDay));
  const elapsed = Math.max(0, params.elapsedSeconds);
  if (rate <= 0) {
    return { uncollectedMicro: current, addedMicro: 0, storageCapMicro: 0, dailyMinedMicro: dailyMined };
  }
  let storageCapMicro = Math.floor((rate * MICRO_DIAMOND * storageHours) / 24);
  let remainingDaily = storageCapMicro;
  if (dailyCap > 0) {
    const dailyCapMicro = dailyCap * MICRO_DIAMOND;
    storageCapMicro = Math.min(storageCapMicro, dailyCapMicro);
    remainingDaily = Math.max(0, dailyCapMicro - dailyMined);
  }
  const roomStorage = Math.max(0, storageCapMicro - current);
  const rawAccrual = Math.floor((rate * MICRO_DIAMOND * elapsed) / 86_400);
  const addedMicro = Math.max(0, Math.min(rawAccrual, roomStorage, remainingDaily));
  return {
    uncollectedMicro: current + addedMicro,
    addedMicro,
    storageCapMicro,
    dailyMinedMicro: dailyMined + addedMicro,
  };
}

/** Smooth display-only estimate between server polls; server always re-calculates on collect. */
export function liveMiningEstimate(status: MiningStatus, elapsedMs: number) {
  if (!status.enabled || status.ratePerDay <= 0) {
    return { uncollectedMicro: status.uncollectedMicro, claimable: status.claimableDiamonds, secondsToFull: status.secondsToFull };
  }
  const settled = settleMiningMicro({
    uncollectedMicro: status.uncollectedMicro,
    ratePerDay: status.ratePerDay,
    elapsedSeconds: Math.max(0, elapsedMs / 1000),
    storageCapHours: status.storageCapHours,
    dailyCap: status.dailyCap,
    dailyMinedMicro: status.dailyMinedMicro,
  });
  const room = Math.max(0, settled.storageCapMicro - settled.uncollectedMicro);
  const secondsToFull = room > 0 ? Math.ceil((room * 86_400) / (status.ratePerDay * MICRO_DIAMOND)) : 0;
  return {
    uncollectedMicro: settled.uncollectedMicro,
    claimable: Math.floor(settled.uncollectedMicro / MICRO_DIAMOND),
    secondsToFull,
  };
}

export function miningPreviewStatus(state: { stage: number; vip: number; vipExp: number }, now = new Date()): MiningStatus {
  const clearedStage = Math.max(0, Math.floor(state.stage) - 1);
  const vip = effectiveVipLevel(state.vip, state.vipExp);
  const resetsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)).toISOString();
  return {
    enabled: true,
    vip,
    accountAgeDays: 0,
    minAccountAgeDays: MINING_MIN_ACCOUNT_DAYS,
    clearedStage,
    minCampaignStage: MINING_MIN_CAMPAIGN_STAGE,
    minHeroLevel: MINING_MIN_HERO_LEVEL,
    slotUnlockStages: [...MINING_SLOT_UNLOCK_STAGES],
    unlockedSlots: 0,
    ratesPerDay: { ...MINING_RATES_PER_DAY },
    slots: [],
    ratePerDay: 0,
    ratePerHour: 0,
    uncollectedMicro: 0,
    claimableDiamonds: 0,
    storageCapMicro: 0,
    storageCapHours: MINING_STORAGE_HOURS,
    dailyCap: 0,
    dailyMinedMicro: 0,
    dailyCollected: 0,
    totalMined: 0,
    weekMined: 0,
    secondsToFull: 0,
    templeTheme: "default",
    serverNow: now.toISOString(),
    resetsAt,
    accounting: { purchased: 0, freeEarned: 0, mined: 0, campaign: 0, withdrawable: 0, nonWithdrawable: 0 },
    history: [],
  };
}