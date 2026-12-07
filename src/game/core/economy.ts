import { vipDef } from "./vip";
import { heroLevelCost } from "./heroLeveling";
import { campaignMilestoneDiamonds } from "./diamondMining";
export { MAX_HERO_LEVEL } from "./heroLeveling";
/** Pure game rules (tested). */
export const ENERGY_MAX = 240;
export const ENERGY_REGEN_MS = 60_000; // +1 energy per minute
export const STAGE_ENERGY_COST = 6;
export const IDLE_CAP_MS = 12 * 3600_000; // AFK chest fills for up to 12h
export const idleCapMs = (vip = 0) => vipDef(vip).afkCapHours * 3600_000;
export const BASIC_SUMMON_SINGLE_GOLD = 100_000;
export const BASIC_SUMMON_TEN_GOLD = 900_000;
export const HEROIC_SUMMON_SINGLE_DIAMONDS = 10_000;
export const HEROIC_SUMMON_FIVE_DIAMONDS = 45_000;
export const HEROIC_SUMMON_TEN_DIAMONDS = 85_000;
/** Legacy single-pull reference used by quick-summon entry points. */
export const SUMMON_COST = HEROIC_SUMMON_SINGLE_DIAMONDS;
export const basicSummonCost = (count: 1 | 10) => count === 1 ? BASIC_SUMMON_SINGLE_GOLD : BASIC_SUMMON_TEN_GOLD;
export const heroicSummonCost = (count: 1 | 5 | 10) => count === 1 ? HEROIC_SUMMON_SINGLE_DIAMONDS : count === 5 ? HEROIC_SUMMON_FIVE_DIAMONDS : HEROIC_SUMMON_TEN_DIAMONDS;
export type SummonMode = "basic" | "heroic";
export function summonPrice(mode: SummonMode, count: number) {
  if (mode === "basic") return count === 1 || count === 10 ? { currency: "gold" as const, cost: basicSummonCost(count) } : null;
  if (count === 1 || count === 5 || count === 10) return { currency: "diamonds" as const, cost: heroicSummonCost(count) };
  // Compatibility for older clients. The present screen only offers 1, 5 and 10.
  return count === 100 ? { currency: "diamonds" as const, cost: SUMMON_COST * count } : null;
}
/** Compatibility for gold-only displays; upgrades themselves use the full dual-resource quote. */
export const UPGRADE_COST = (level: number) => heroLevelCost(level).gold;

export const STAGES_PER_CHAPTER = 10;
export const stageLabel = (stage: number) => `${Math.floor((stage - 1) / STAGES_PER_CHAPTER) + 1}-${((stage - 1) % STAGES_PER_CHAPTER) + 1}`;

/** Idle income per minute at a given highest-cleared stage. */
export const idleRatePerMin = (stage: number) => ({
  gold: Math.round(60 * Math.pow(1.06, stage - 1)),
  exp: Math.round(30 * Math.pow(1.05, stage - 1)),
  diamonds: 0.05, // ~3/hour
});

export function idleLoot(stage: number, elapsedMs: number, vip = 0) {
  const safeElapsed = Math.max(elapsedMs, 0);
  const perks = vipDef(vip);
  const resourceMins = Math.min(safeElapsed, idleCapMs(vip)) / 60_000;
  // Withdrawable diamonds never receive VIP multipliers or extended storage caps.
  const diamondMins = Math.min(safeElapsed, IDLE_CAP_MS) / 60_000;
  const r = idleRatePerMin(stage);
  return {
    gold: Math.floor(r.gold * resourceMins * (1 + perks.afkGoldPct / 100)),
    exp: Math.floor(r.exp * resourceMins * (1 + perks.afkExpPct / 100)),
    diamonds: Math.floor(r.diamonds * diamondMins),
  };
}

export function regenEnergy(energy: number, lastMs: number, nowMs: number) {
  if (energy >= ENERGY_MAX) return { energy, last: nowMs };
  const gained = Math.floor((nowMs - lastMs) / ENERGY_REGEN_MS);
  if (gained <= 0) return { energy, last: lastMs };
  const e = Math.min(ENERGY_MAX, energy + gained);
  return { energy: e, last: e >= ENERGY_MAX ? nowMs : lastMs + gained * ENERGY_REGEN_MS };
}

export const stageRewards = (stage: number) => ({
  gold: Math.round(2000 * Math.pow(1.08, stage - 1)),
  exp: Math.round(500 * Math.pow(1.07, stage - 1)),
  diamonds: campaignMilestoneDiamonds(stage),
});

/** Enemy stat multiplier vs a level-1 hero. */
export const enemyScale = (stage: number) => 0.55 * Math.pow(1.1, stage - 1);
/** Player hero stat multiplier by level. */
export const levelScale = (level: number) => 1 + 0.1 * (level - 1);
