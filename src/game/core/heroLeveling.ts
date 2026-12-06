/** Approved level costs. Shared by cloud validation and client quotes, never by star ascension. */
export const MAX_HERO_LEVEL = 200;
export const HERO_LEVEL_COSTS = [
  { level: 1, gold: 100, exp: 50 },
  { level: 10, gold: 800, exp: 400 },
  { level: 20, gold: 2_000, exp: 1_000 },
  { level: 40, gold: 6_000, exp: 3_000 },
  { level: 60, gold: 15_000, exp: 7_500 },
  { level: 80, gold: 35_000, exp: 17_500 },
  { level: 100, gold: 75_000, exp: 37_500 },
  { level: 150, gold: 250_000, exp: 125_000 },
  { level: 200, gold: 600_000, exp: 300_000 },
] as const;
export type HeroUpgradeCount = 1 | 5 | 10 | "max";
export type HeroLevelCost = { gold: number; exp: number };
export function heroLevelCost(level: number, costs: readonly { level: number; gold: number; exp: number }[] = HERO_LEVEL_COSTS): HeroLevelCost {
  if (!Number.isSafeInteger(level) || level < 1 || level > MAX_HERO_LEVEL) throw new RangeError("Invalid hero level");
  let previous = costs[0];
  if (!previous) throw new RangeError("Missing hero costs");
  for (const next of costs) {
    if (level <= next.level) {
      const ratio = next.level === previous.level ? 0 : (level - previous.level) / (next.level - previous.level);
      return { gold: Math.round(previous.gold + (next.gold - previous.gold) * ratio), exp: Math.round(previous.exp + (next.exp - previous.exp) * ratio) };
    }
    previous = next;
  }
  return { gold: previous.gold, exp: previous.exp };
}
export function heroUpgradeQuote(level: number, count: HeroUpgradeCount, gold: number, exp: number, costs: readonly { level: number; gold: number; exp: number }[] = HERO_LEVEL_COSTS) {
  const from = Number.isSafeInteger(level) && level >= 1 ? level : 1;
  const remaining = Math.max(0, MAX_HERO_LEVEL - from);
  const requested = count === "max" ? remaining : Math.min(count, remaining);
  let levels = 0, goldCost = 0, expCost = 0;
  for (let i = 0; i < requested; i++) {
    const cost = heroLevelCost(from + i, costs);
    if (count === "max" && (goldCost + cost.gold > gold || expCost + cost.exp > exp)) break;
    goldCost += cost.gold; expCost += cost.exp; levels++;
  }
  return { from, to: from + levels, levels, gold: goldCost, exp: expCost,
    missingGold: Math.max(0, goldCost - gold), missingExp: Math.max(0, expCost - exp),
    canUpgrade: levels > 0 && Number.isFinite(gold) && Number.isFinite(exp) && gold >= goldCost && exp >= expCost };
}