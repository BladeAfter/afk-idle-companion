import { addMissionProgress } from "./missions";
import { friendshipCost } from "./friendship";
import { ownedHeroes } from "./heroOwnership";
import { summonPrice } from "./economy";
import { currentSummonHeroes } from "./summonConfig";
import { activeBannerRule, drawSummonBatch, normalizeSummonPity, validateSummonPools, type SummonConfig, type SummonModeId } from "./summonSystem";
import { effectiveVipLevel, vipLevelForExp } from "./vip";

export interface SummonResultItem { heroId: string; rarity: string; guarantee: string | null; banner: string }
export function prepareSummon(current: Record<string, unknown>, mode: SummonModeId, count: 1 | 5 | 10, config: SummonConfig, random: () => number) {
  const price = mode === "friendship" ? { currency: "hearts" as const, cost: friendshipCost(count === 5 ? 10 : count) } : summonPrice(mode, count);
  if (!price || (mode === "friendship" && count === 5)) throw new Error("invalid");
  const pool = currentSummonHeroes();
  if (validateSummonPools(config, pool).length) throw new Error("pool");
  const pity = normalizeSummonPity(current["summonPity"]);
  const rule = activeBannerRule(config.modes[mode]);
  const batch = drawSummonBatch(mode, rule, pity[mode], pool, count, random);
  pity[mode] = batch.pity;
  const next: Record<string, unknown> = { ...current, summonPity: pity };
  const shards = { ...((current["shards"] as Record<string, number> | undefined) ?? {}) };
  for (const draw of batch.draws) shards[draw.hero.id] = (shards[draw.hero.id] ?? 0) + 10;
  next["shards"] = shards;
  next["ownedHeroIds"] = ownedHeroes(next).map(hero => hero.id);
  const stats = { ...((current["stats"] as Record<string, number> | undefined) ?? {}) };
  stats["summons"] = (stats["summons"] ?? 0) + count;
  next["stats"] = stats;
  next["missionStats"] = addMissionProgress((current["missionStats"] as Parameters<typeof addMissionProgress>[0] | undefined) ?? {}, "summons", count);
  if (price.currency !== "hearts") {
    const balance = Number(current[price.currency] ?? 0);
    if (!Number.isFinite(balance) || balance < price.cost) throw new Error("balance");
    next[price.currency] = balance - price.cost;
  }
  if (mode === "heroic") {
    const vipExp = Math.max(0, Number(current["vipExp"] ?? 0)) + price.cost;
    next["vipExp"] = vipExp;
    next["vip"] = Math.max(effectiveVipLevel(Number(current["vip"] ?? 0), Number(current["vipExp"] ?? 0)), vipLevelForExp(vipExp));
  }
  const results: SummonResultItem[] = batch.draws.map(draw => ({ heroId: draw.hero.id, rarity: draw.rarity, guarantee: draw.guarantee, banner: rule.featuredHeroId ?? "" }));
  return { next, results, pity, price };
}
