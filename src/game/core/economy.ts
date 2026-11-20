/** Pure game rules (tested). */
export const ENERGY_MAX = 240;
export const ENERGY_REGEN_MS = 60_000; // +1 energy per minute
export const STAGE_ENERGY_COST = 6;
export const IDLE_CAP_MS = 12 * 3600_000; // AFK chest fills for up to 12h
export const SUMMON_COST = 300;
export const UPGRADE_COST = (level: number) => Math.round(1000 * Math.pow(1.15, level - 1));
export const MAX_HERO_LEVEL = 200;

export const STAGES_PER_CHAPTER = 10;
export const stageLabel = (stage: number) => `${Math.floor((stage - 1) / STAGES_PER_CHAPTER) + 1}-${((stage - 1) % STAGES_PER_CHAPTER) + 1}`;

/** Idle income per minute at a given highest-cleared stage. */
export const idleRatePerMin = (stage: number) => ({
  gold: Math.round(60 * Math.pow(1.06, stage - 1)),
  exp: Math.round(30 * Math.pow(1.05, stage - 1)),
  diamonds: 0.05, // ~3/hour
});

export function idleLoot(stage: number, elapsedMs: number) {
  const mins = Math.min(Math.max(elapsedMs, 0), IDLE_CAP_MS) / 60_000;
  const r = idleRatePerMin(stage);
  return { gold: Math.floor(r.gold * mins), exp: Math.floor(r.exp * mins), diamonds: Math.floor(r.diamonds * mins) };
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
  diamonds: stage % 5 === 0 ? 50 : 10,
});

/** Enemy stat multiplier vs a level-1 hero. */
export const enemyScale = (stage: number) => 0.55 * Math.pow(1.1, stage - 1);
/** Player hero stat multiplier by level. */
export const levelScale = (level: number) => 1 + 0.1 * (level - 1);
