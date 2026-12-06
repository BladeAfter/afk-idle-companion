export const HERO_POTIONS = [
  { id: "basic", xp: 100, rarity: "n", quantity: 20, gems: 200, dailyLimit: 10, chapter: 1 },
  { id: "medium", xp: 500, rarity: "r", quantity: 20, gems: 900, dailyLimit: 8, chapter: 2 },
  { id: "advanced", xp: 2_500, rarity: "sr", quantity: 10, gems: 2_000, dailyLimit: 5, chapter: 5 },
  { id: "superior", xp: 5_000, rarity: "ssr", quantity: 10, gems: 3_800, dailyLimit: 4, chapter: 10 },
  { id: "legendary", xp: 10_000, rarity: "ur", quantity: 10, gems: 7_200, dailyLimit: 3, chapter: 15 },
  { id: "divine", xp: 50_000, rarity: "lr", quantity: 5, gems: 17_000, dailyLimit: 2, chapter: 25 },
] as const;
export type HeroPotionId = typeof HERO_POTIONS[number]["id"];
export type PotionInventory = Partial<Record<HeroPotionId, number>>;
export const HERO_XP_REWARDS = {
  campaign: { base: 100, cap: 10_000 }, miniboss: { base: 500, cap: 20_000 }, campaignBoss: { base: 1_500, cap: 50_000 },
  tower: { base: 200, cap: 15_000 }, towerBoss: { base: 2_000, cap: 60_000 }, worldBoss: { base: 3_000, cap: 50_000 },
  guildBoss: { base: 2_500, cap: 40_000 }, guildWarWin: { base: 5_000, cap: 50_000 }, guildWarLoss: { base: 1_500, cap: 15_000 },
  arenaWin: { base: 300, cap: 5_000 }, expDungeon: { base: 1_000, cap: 100_000 }, event: { base: 5_000, cap: 150_000 },
} as const;
/** Deterministic, capped growth: 10% of base per content tier, participation never boosts rewards. */
export function heroPotionReward(activity: keyof typeof HERO_XP_REWARDS, tier = 1, participation = 1, rewards: Record<keyof typeof HERO_XP_REWARDS, { base: number; cap: number }> = HERO_XP_REWARDS) {
  const rule = rewards[activity];
  if (!Number.isFinite(tier) || !Number.isFinite(participation) || participation <= 0) return 0;
  const amount = Math.min(rule.cap, Math.round(rule.base * (1 + .1 * Math.max(0, Math.floor(tier) - 1)))) * Math.min(1, participation);
  return Math.floor(amount / 100) * 100;
}
export function potionsForXp(amount: number): PotionInventory {
  const result: PotionInventory = {};
  let remaining = Number.isSafeInteger(amount) && amount > 0 ? amount : 0;
  for (const potion of [...HERO_POTIONS].reverse()) {
    const count = Math.floor(remaining / potion.xp);
    if (count) { result[potion.id] = count; remaining -= count * potion.xp; }
  }
  return result;
}
export function addPotionReward(inventory: PotionInventory, amount: number): PotionInventory {
  const next = { ...inventory };
  for (const [id, count] of Object.entries(potionsForXp(amount))) {
    const key = id as HeroPotionId;
    next[key] = (next[key] ?? 0) + count;
  }
  return next;
}
export const campaignChapter = (stage: number) => Math.max(1, Math.floor((stage - 1) / 10) + 1);
export const campaignXpActivity = (stage: number) => stage % 10 === 0 ? "campaignBoss" : stage % 5 === 0 ? "miniboss" : "campaign";
export const towerXpActivity = (floor: number) => floor % 10 === 0 ? "towerBoss" : "tower";