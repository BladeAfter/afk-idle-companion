/** Permanent VIP system (VIP 0–15): cumulative EXP from eligible diamond consumption. */
export const VIP_MAX_LEVEL = 15;
export const BASE_GUILD_BOSS_ATTEMPTS = 3;

export type VipVisualTier = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface VipGift {
  gold: number;
  exp: number;
  energy: number;
  heroId: string;
  shards: number;
  gearId: string;
  titleKey: string;
}

export interface VipLevelDef {
  level: number;
  requiredExp: number;
  afkGoldPct: number;
  afkExpPct: number;
  afkCapHours: number;
  extraDungeonAttempts: number;
  arenaDailyAttempts: number;
  arenaDailyPurchases: number;
  tier: VipVisualTier;
  subRank: 0 | 1 | 2 | 3;
  gift: VipGift | null;
}

export const VIP_ELIGIBLE_SOURCES = [
  "direct_purchase",
  "market_purchase",
  "heroic_summon",
  "fortune",
  "shop_buy",
  "arena_attempt",
  "guild_creation",
] as const;

export type VipEligibleSource = (typeof VIP_ELIGIBLE_SOURCES)[number];

export const VIP_LEVELS: readonly VipLevelDef[] = [
  { level: 0, requiredExp: 0, afkGoldPct: 0, afkExpPct: 0, afkCapHours: 12, extraDungeonAttempts: 0, arenaDailyAttempts: 5, arenaDailyPurchases: 2, tier: 0, subRank: 0, gift: null },
  { level: 1, requiredExp: 30_000, afkGoldPct: 5, afkExpPct: 5, afkCapHours: 13, extraDungeonAttempts: 0, arenaDailyAttempts: 6, arenaDailyPurchases: 2, tier: 1, subRank: 1, gift: { gold: 100_000, exp: 10_000, energy: 60, heroId: "bc-noelle", shards: 15, gearId: "sword-r-1", titleKey: "vip.title.1" } },
  { level: 2, requiredExp: 60_000, afkGoldPct: 10, afkExpPct: 8, afkCapHours: 14, extraDungeonAttempts: 0, arenaDailyAttempts: 6, arenaDailyPurchases: 3, tier: 1, subRank: 2, gift: { gold: 180_000, exp: 20_000, energy: 90, heroId: "bc-magna", shards: 25, gearId: "armor-r-1", titleKey: "vip.title.2" } },
  { level: 3, requiredExp: 100_000, afkGoldPct: 15, afkExpPct: 12, afkCapHours: 15, extraDungeonAttempts: 1, arenaDailyAttempts: 7, arenaDailyPurchases: 3, tier: 1, subRank: 3, gift: { gold: 300_000, exp: 35_000, energy: 120, heroId: "bc-luck", shards: 30, gearId: "boots-sr-1", titleKey: "vip.title.3" } },
  { level: 4, requiredExp: 150_000, afkGoldPct: 20, afkExpPct: 16, afkCapHours: 16, extraDungeonAttempts: 1, arenaDailyAttempts: 7, arenaDailyPurchases: 4, tier: 2, subRank: 1, gift: { gold: 450_000, exp: 55_000, energy: 150, heroId: "clover-11", shards: 20, gearId: "staff-sr-1", titleKey: "vip.title.4" } },
  { level: 5, requiredExp: 220_000, afkGoldPct: 25, afkExpPct: 20, afkCapHours: 17, extraDungeonAttempts: 1, arenaDailyAttempts: 8, arenaDailyPurchases: 4, tier: 2, subRank: 2, gift: { gold: 650_000, exp: 80_000, energy: 180, heroId: "clover-12", shards: 25, gearId: "amulet-sr-1", titleKey: "vip.title.5" } },
  { level: 6, requiredExp: 320_000, afkGoldPct: 30, afkExpPct: 25, afkCapHours: 18, extraDungeonAttempts: 2, arenaDailyAttempts: 8, arenaDailyPurchases: 5, tier: 2, subRank: 3, gift: { gold: 900_000, exp: 120_000, energy: 200, heroId: "clover-13", shards: 30, gearId: "sword-ssr-1", titleKey: "vip.title.6" } },
  { level: 7, requiredExp: 450_000, afkGoldPct: 35, afkExpPct: 30, afkCapHours: 19, extraDungeonAttempts: 2, arenaDailyAttempts: 9, arenaDailyPurchases: 5, tier: 3, subRank: 1, gift: { gold: 1_250_000, exp: 170_000, energy: 220, heroId: "bc-yami", shards: 25, gearId: "armor-ssr-1", titleKey: "vip.title.7" } },
  { level: 8, requiredExp: 600_000, afkGoldPct: 40, afkExpPct: 35, afkCapHours: 20, extraDungeonAttempts: 2, arenaDailyAttempts: 9, arenaDailyPurchases: 6, tier: 3, subRank: 2, gift: { gold: 1_700_000, exp: 230_000, energy: 240, heroId: "db-android-18", shards: 30, gearId: "boots-ssr-1", titleKey: "vip.title.8" } },
  { level: 9, requiredExp: 800_000, afkGoldPct: 50, afkExpPct: 40, afkCapHours: 21, extraDungeonAttempts: 3, arenaDailyAttempts: 10, arenaDailyPurchases: 6, tier: 3, subRank: 3, gift: { gold: 2_300_000, exp: 310_000, energy: 240, heroId: "db-vegeta", shards: 35, gearId: "staff-ssr-1", titleKey: "vip.title.9" } },
  { level: 10, requiredExp: 1_100_000, afkGoldPct: 60, afkExpPct: 45, afkCapHours: 22, extraDungeonAttempts: 3, arenaDailyAttempts: 11, arenaDailyPurchases: 7, tier: 4, subRank: 1, gift: { gold: 3_100_000, exp: 420_000, energy: 240, heroId: "db-goku", shards: 40, gearId: "sword-ur-1", titleKey: "vip.title.10" } },
  { level: 11, requiredExp: 1_500_000, afkGoldPct: 70, afkExpPct: 50, afkCapHours: 24, extraDungeonAttempts: 3, arenaDailyAttempts: 12, arenaDailyPurchases: 7, tier: 4, subRank: 2, gift: { gold: 4_200_000, exp: 560_000, energy: 240, heroId: "db-majin-boo", shards: 45, gearId: "armor-ur-1", titleKey: "vip.title.11" } },
  { level: 12, requiredExp: 2_000_000, afkGoldPct: 80, afkExpPct: 60, afkCapHours: 26, extraDungeonAttempts: 4, arenaDailyAttempts: 13, arenaDailyPurchases: 8, tier: 4, subRank: 3, gift: { gold: 5_600_000, exp: 750_000, energy: 240, heroId: "db-bardock", shards: 50, gearId: "amulet-ur-1", titleKey: "vip.title.12" } },
  { level: 13, requiredExp: 2_700_000, afkGoldPct: 90, afkExpPct: 70, afkCapHours: 28, extraDungeonAttempts: 4, arenaDailyAttempts: 14, arenaDailyPurchases: 8, tier: 5, subRank: 1, gift: { gold: 7_500_000, exp: 1_000_000, energy: 240, heroId: "bc-yuno", shards: 40, gearId: "sword-lr-1", titleKey: "vip.title.13" } },
  { level: 14, requiredExp: 3_500_000, afkGoldPct: 100, afkExpPct: 85, afkCapHours: 30, extraDungeonAttempts: 4, arenaDailyAttempts: 15, arenaDailyPurchases: 9, tier: 5, subRank: 2, gift: { gold: 10_000_000, exp: 1_400_000, energy: 240, heroId: "bc-asta", shards: 50, gearId: "armor-lr-1", titleKey: "vip.title.14" } },
  { level: 15, requiredExp: 5_000_000, afkGoldPct: 120, afkExpPct: 100, afkCapHours: 36, extraDungeonAttempts: 5, arenaDailyAttempts: 20, arenaDailyPurchases: 10, tier: 6, subRank: 1, gift: { gold: 15_000_000, exp: 2_000_000, energy: 240, heroId: "db-vegetto", shards: 60, gearId: "amulet-lr-1", titleKey: "vip.title.15" } },
] as const;

export function clampVipLevel(level: number): number {
  if (!Number.isFinite(level) || level <= 0) return 0;
  return Math.min(VIP_MAX_LEVEL, Math.floor(level));
}

export function vipDef(level: number): VipLevelDef {
  return VIP_LEVELS[clampVipLevel(level)] ?? VIP_LEVELS[0]!;
}

export function vipLevelForExp(exp: number): number {
  const safe = Number.isFinite(exp) && exp > 0 ? Math.floor(exp) : 0;
  let level = 0;
  for (let i = 1; i <= VIP_MAX_LEVEL; i++) {
    if (safe >= VIP_LEVELS[i]!.requiredExp) level = i;
    else break;
  }
  return level;
}

export function effectiveVipLevel(vip: number | undefined, vipExp: number | undefined): number {
  return Math.max(clampVipLevel(vip ?? 0), vipLevelForExp(vipExp ?? 0));
}

export function vipVisualTier(level: number): VipVisualTier {
  return vipDef(level).tier;
}

/** Direct unlock cost: only the difference between target threshold and accumulated EXP. */
export function vipDirectCost(currentExp: number, targetLevel: number): number {
  const lvl = clampVipLevel(targetLevel);
  if (lvl < 1) return 0;
  const safeExp = Number.isFinite(currentExp) && currentExp > 0 ? Math.floor(currentExp) : 0;
  return Math.max(0, vipDef(lvl).requiredExp - safeExp);
}

export function vipProgress(currentExp: number) {
  const exp = Number.isFinite(currentExp) && currentExp > 0 ? Math.floor(currentExp) : 0;
  const level = vipLevelForExp(exp);
  const currentThreshold = vipDef(level).requiredExp;
  const nextLevel = level < VIP_MAX_LEVEL ? level + 1 : null;
  const nextThreshold = nextLevel !== null ? vipDef(nextLevel).requiredExp : currentThreshold;
  const remaining = nextLevel !== null ? Math.max(0, nextThreshold - exp) : 0;
  const span = Math.max(1, nextThreshold - currentThreshold);
  const ratio = nextLevel === null ? 1 : Math.min(1, Math.max(0, (exp - currentThreshold) / span));
  return { level, exp, nextLevel, currentThreshold, nextThreshold, remaining, ratio };
}

export function vipGuildBossLimit(vip: number): number {
  return BASE_GUILD_BOSS_ATTEMPTS + vipDef(vip).extraDungeonAttempts;
}

export function vipArenaDailyLimit(vip: number): number {
  return vipDef(vip).arenaDailyAttempts;
}

export function vipArenaPurchaseLimit(vip: number): number {
  return vipDef(vip).arenaDailyPurchases;
}

export function vipUnclaimedGiftLevels(vip: number, claimed: readonly number[]): number[] {
  const max = clampVipLevel(vip);
  const seen = new Set(claimed);
  const out: number[] = [];
  for (let l = 1; l <= max; l++) if (!seen.has(l)) out.push(l);
  return out;
}

export function isVipEligibleSource(source: string): source is VipEligibleSource {
  return (VIP_ELIGIBLE_SOURCES as readonly string[]).includes(source);
}