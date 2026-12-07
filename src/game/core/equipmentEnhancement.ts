export type EquipmentRarity = "n" | "r" | "sr" | "ssr" | "ur" | "lr";
export type EquipmentMaterial = "basic_stone" | "advanced_stone" | "supreme_stone" | "ascension_rune";

export interface EquipmentRarityRule {
  maxLevel: number;
  costMultiplier: number;
  maxStars: number;
  starCaps: readonly number[];
  material: Exclude<EquipmentMaterial, "ascension_rune">;
}

export interface EquipmentEnhancementRules {
  goldBase: number;
  linearLevelFactor: number;
  quadraticLevelFactor: number;
  levelStatBonus: number;
  starStatBonus: number;
  ascensionGoldBase: number;
  ascensionRunesPerStar: number;
  dismantleGoldRefund: number;
  dismantleStoneRefund: number;
  rarities: Record<EquipmentRarity, EquipmentRarityRule>;
}

export const DEFAULT_EQUIPMENT_ENHANCEMENT_RULES: EquipmentEnhancementRules = {
  goldBase: 1_000,
  linearLevelFactor: 0.08,
  quadraticLevelFactor: 0.004,
  levelStatBonus: 0.025,
  starStatBonus: 0.1,
  ascensionGoldBase: 5_000,
  ascensionRunesPerStar: 2,
  dismantleGoldRefund: 0.6,
  dismantleStoneRefund: 0.7,
  rarities: {
    n: { maxLevel: 30, costMultiplier: 1, maxStars: 1, starCaps: [30], material: "basic_stone" },
    r: { maxLevel: 50, costMultiplier: 1.5, maxStars: 2, starCaps: [25, 50], material: "basic_stone" },
    sr: { maxLevel: 70, costMultiplier: 2.5, maxStars: 3, starCaps: [25, 50, 70], material: "advanced_stone" },
    ssr: { maxLevel: 100, costMultiplier: 4, maxStars: 4, starCaps: [25, 50, 75, 100], material: "advanced_stone" },
    ur: { maxLevel: 150, costMultiplier: 6, maxStars: 5, starCaps: [30, 60, 90, 120, 150], material: "supreme_stone" },
    lr: { maxLevel: 200, costMultiplier: 10, maxStars: 6, starCaps: [35, 70, 105, 140, 175, 200], material: "supreme_stone" },
  },
};

export interface EnhancementItemState {
  rarity: EquipmentRarity;
  level: number;
  stars: number;
}

export interface EnhancementResources {
  gold: number;
  basicStone: number;
  advancedStone: number;
  supremeStone: number;
  ascensionRune: number;
}

export type EnhancementRequest =
  | { mode: "fixed"; levels: 1 | 10 }
  | { mode: "max" };

export interface EnhancementQuote {
  currentLevel: number;
  nextLevel: number;
  requestedLevels: number;
  levels: number;
  goldCost: number;
  material: Exclude<EquipmentMaterial, "ascension_rune">;
  materialCost: number;
  starCap: number;
  maxLevel: number;
  blockedByStar: boolean;
  enoughGold: boolean;
  enoughMaterial: boolean;
  canApply: boolean;
}

export interface AscensionQuote {
  currentStars: number;
  nextStars: number;
  goldCost: number;
  runeCost: number;
  requiredLevel: number;
  canApply: boolean;
  reason: "ok" | "max_stars" | "level_required" | "insufficient_gold" | "insufficient_runes";
}

const finiteNonNegative = (value: number) => Number.isFinite(value) && value >= 0;

export function equipmentRarityRule(
  rarity: EquipmentRarity,
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
): EquipmentRarityRule {
  return rules.rarities[rarity];
}

export function enhancementGoldCost(
  rarity: EquipmentRarity,
  currentLevel: number,
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
): number {
  if (!Number.isInteger(currentLevel) || currentLevel < 0) throw new Error("Invalid enhancement level");
  const rule = equipmentRarityRule(rarity, rules);
  if (currentLevel >= rule.maxLevel) throw new Error("Enhancement level cap reached");
  return Math.ceil(
    rules.goldBase
      * (1 + rules.linearLevelFactor * currentLevel + rules.quadraticLevelFactor * currentLevel ** 2)
      * rule.costMultiplier,
  );
}

export function enhancementStoneCost(currentLevel: number): number {
  if (!Number.isInteger(currentLevel) || currentLevel < 0) throw new Error("Invalid enhancement level");
  return 1 + Math.floor(currentLevel / 10);
}

export function currentStarCap(
  item: EnhancementItemState,
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
): number {
  const rule = equipmentRarityRule(item.rarity, rules);
  if (!Number.isInteger(item.stars) || item.stars < 1 || item.stars > rule.maxStars) {
    throw new Error("Invalid equipment stars");
  }
  const cap = rule.starCaps[item.stars - 1];
  if (cap === undefined) throw new Error("Missing equipment star cap");
  return cap;
}

function materialBalance(resources: EnhancementResources, material: EquipmentMaterial): number {
  if (material === "basic_stone") return resources.basicStone;
  if (material === "advanced_stone") return resources.advancedStone;
  if (material === "supreme_stone") return resources.supremeStone;
  return resources.ascensionRune;
}

export function quoteEquipmentEnhancement(
  item: EnhancementItemState,
  request: EnhancementRequest,
  resources: EnhancementResources,
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
): EnhancementQuote {
  if (!Number.isInteger(item.level) || item.level < 0) throw new Error("Invalid enhancement level");
  const rule = equipmentRarityRule(item.rarity, rules);
  if (item.level > rule.maxLevel) throw new Error("Enhancement exceeds rarity cap");
  const starCap = currentStarCap(item, rules);
  if (item.level > starCap) throw new Error("Enhancement exceeds current star cap");
  const availableLevels = Math.max(0, starCap - item.level);
  const requestedLevels = request.mode === "max" ? availableLevels : Math.min(request.levels, availableLevels);
  const targetLevels = request.mode === "max"
    ? requestedLevels
    : requestedLevels;
  let goldCost = 0;
  let materialCost = 0;
  let affordableLevels = 0;

  for (let index = 0; index < targetLevels; index += 1) {
    const level = item.level + index;
    const nextGold = enhancementGoldCost(item.rarity, level, rules);
    const nextMaterial = enhancementStoneCost(level);
    if (request.mode === "max") {
      if (goldCost + nextGold > resources.gold) break;
      if (materialCost + nextMaterial > materialBalance(resources, rule.material)) break;
    }
    goldCost += nextGold;
    materialCost += nextMaterial;
    affordableLevels += 1;
  }

  const levels = request.mode === "max" ? affordableLevels : targetLevels;
  const enoughGold = goldCost <= resources.gold;
  const enoughMaterial = materialCost <= materialBalance(resources, rule.material);
  return {
    currentLevel: item.level,
    nextLevel: item.level + levels,
    requestedLevels,
    levels,
    goldCost,
    material: rule.material,
    materialCost,
    starCap,
    maxLevel: rule.maxLevel,
    blockedByStar: item.level >= starCap && item.level < rule.maxLevel,
    enoughGold,
    enoughMaterial,
    canApply: levels > 0 && enoughGold && enoughMaterial,
  };
}

export function quoteEquipmentAscension(
  item: EnhancementItemState,
  resources: EnhancementResources,
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
): AscensionQuote {
  const rule = equipmentRarityRule(item.rarity, rules);
  const requiredLevel = currentStarCap(item, rules);
  const maxed = item.stars >= rule.maxStars;
  const goldCost = maxed ? 0 : Math.ceil(rules.ascensionGoldBase * rule.costMultiplier * item.stars);
  const runeCost = maxed ? 0 : rules.ascensionRunesPerStar * item.stars;
  const reason = maxed
    ? "max_stars"
    : item.level < requiredLevel
      ? "level_required"
      : resources.gold < goldCost
        ? "insufficient_gold"
        : resources.ascensionRune < runeCost
          ? "insufficient_runes"
          : "ok";
  return {
    currentStars: item.stars,
    nextStars: maxed ? item.stars : item.stars + 1,
    goldCost,
    runeCost,
    requiredLevel,
    canApply: reason === "ok",
    reason,
  };
}

export function enhancedEquipmentStat(
  base: number,
  level: number,
  stars: number,
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
): number {
  if (!finiteNonNegative(base) || !Number.isInteger(level) || level < 0 || !Number.isInteger(stars) || stars < 1) {
    throw new Error("Invalid equipment stat input");
  }
  return base * (1 + level * rules.levelStatBonus + (stars - 1) * rules.starStatBonus);
}

export function enhancedEquipmentStats<T extends Record<string, number>>(
  base: T,
  level: number,
  stars: number,
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
): T {
  return Object.fromEntries(
    Object.entries(base).map(([key, value]) => [key, enhancedEquipmentStat(value, level, stars, rules)]),
  ) as T;
}

export function quoteDismantleRefund(
  investedGold: number,
  investedStones: number,
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
): { gold: number; stones: number } {
  if (!finiteNonNegative(investedGold) || !finiteNonNegative(investedStones)) {
    throw new Error("Invalid equipment investment");
  }
  return {
    gold: Math.floor(investedGold * rules.dismantleGoldRefund),
    stones: Math.floor(investedStones * rules.dismantleStoneRefund),
  };
}

export function simulateEquipmentEnhancementCosts(
  rules: EquipmentEnhancementRules = DEFAULT_EQUIPMENT_ENHANCEMENT_RULES,
) {
  return Object.fromEntries(
    (Object.keys(rules.rarities) as EquipmentRarity[]).map((rarity) => {
      const rule = equipmentRarityRule(rarity, rules);
      let enhancementGold = 0;
      let stones = 0;
      for (let level = 0; level < rule.maxLevel; level += 1) {
        enhancementGold += enhancementGoldCost(rarity, level, rules);
        stones += enhancementStoneCost(level);
      }
      let ascensionGold = 0;
      let runes = 0;
      for (let stars = 1; stars < rule.maxStars; stars += 1) {
        ascensionGold += Math.ceil(rules.ascensionGoldBase * rule.costMultiplier * stars);
        runes += rules.ascensionRunesPerStar * stars;
      }
      return [rarity, {
        enhancementGold,
        ascensionGold,
        totalGold: enhancementGold + ascensionGold,
        stones,
        runes,
        finalLevelCost: enhancementGoldCost(rarity, rule.maxLevel - 1, rules),
      }];
    }),
  ) as Record<EquipmentRarity, {
    enhancementGold: number;
    ascensionGold: number;
    totalGold: number;
    stones: number;
    runes: number;
    finalLevelCost: number;
  }>;
}
