import type { Rarity } from "@/game/heroes/types";

/** Central rarity config — every collection (any anime) uses this; never key rarity off hero names. */
export const RARITIES: Rarity[] = ["common", "rare", "epic", "legendary", "mythic"];
export const RARITY: Record<Rarity, { label: string; pt: string; stars: number; color: string; accent: string }> = {
  common: { label: "COMMON", pt: "Comum", stars: 3, color: "var(--rarity-common)", accent: "var(--rarity-common-soft)" },
  rare: { label: "RARE", pt: "Raro", stars: 4, color: "var(--rarity-rare)", accent: "var(--rarity-rare-soft)" },
  epic: { label: "EPIC", pt: "Épico", stars: 4, color: "var(--rarity-epic)", accent: "var(--rarity-epic-soft)" },
  legendary: { label: "LEGENDARY", pt: "Lendário", stars: 5, color: "var(--rarity-legendary)", accent: "var(--rarity-legendary-soft)" },
  mythic: { label: "MYTHIC", pt: "Mítico", stars: 5, color: "var(--rarity-mythic)", accent: "var(--rarity-legendary)" },
};
export const rarityRank = (r: Rarity) => RARITIES.indexOf(r);

/** Current rarity = base rarity raised by ascension steps, capped at mythic. Appearance only; stats unchanged. */
export function currentRarity(base: Rarity, ascensions = 0): Rarity {
  return RARITIES[Math.min(RARITIES.length - 1, rarityRank(base) + Math.max(0, ascensions))]!;
}
/** Shards needed to ascend from a rarity to the next; null at max. */
export function ascendCost(from: Rarity): number | null {
  const costs: Record<Rarity, number | null> = { common: 20, rare: 40, epic: 60, legendary: 100, mythic: null };
  return costs[from];
}
