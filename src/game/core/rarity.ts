import type { Rarity } from "@/game/heroes/types";

export interface RarityConfig {
  label: string;
  pt: string;
  stars: number;
  color: string;
  accent: string;
  animation: "" | "animate-rarity-pulse" | "animate-rarity-aura";
  sheen: boolean;
  particles: boolean;
}

/** Universal gacha tiers; collections never key rarity behavior off hero names. */
export const RARITIES: Rarity[] = ["n", "r", "sr", "ssr", "ur", "lr"];
export const RARITY: Record<Rarity, RarityConfig> = {
  n: { label: "N", pt: "N", stars: 1, color: "var(--rarity-n)", accent: "var(--rarity-n-soft)", animation: "", sheen: false, particles: false },
  r: { label: "R", pt: "R", stars: 2, color: "var(--rarity-r)", accent: "var(--rarity-r-soft)", animation: "", sheen: false, particles: false },
  sr: { label: "SR", pt: "SR", stars: 3, color: "var(--rarity-sr)", accent: "var(--rarity-sr-soft)", animation: "animate-rarity-pulse", sheen: false, particles: false },
  ssr: { label: "SSR", pt: "SSR", stars: 4, color: "var(--rarity-ssr)", accent: "var(--rarity-ssr-soft)", animation: "", sheen: true, particles: false },
  ur: { label: "UR", pt: "UR", stars: 5, color: "var(--rarity-ur)", accent: "var(--rarity-ur-soft)", animation: "animate-rarity-pulse", sheen: true, particles: true },
  lr: { label: "LR", pt: "LR", stars: 6, color: "var(--rarity-lr)", accent: "var(--rarity-lr-soft)", animation: "animate-rarity-aura", sheen: true, particles: true },
};
export const rarityRank = (r: Rarity) => RARITIES.indexOf(r);

/** Current rarity is derived from the immutable base rarity plus ascension steps. Appearance only; stats unchanged. */
export function currentRarity(base: Rarity, ascensions = 0): Rarity {
  return RARITIES[Math.min(RARITIES.length - 1, rarityRank(base) + Math.max(0, ascensions))]!;
}

/** Evolution stars are independent from the six rarity tiers and capped at ten. */
export { currentStars, MAX_HERO_STARS } from "./stars";

const ASCEND_COSTS: Record<Rarity, number | null> = { n: 20, r: 40, sr: 60, ssr: 100, ur: 150, lr: null };
/** Shards needed to ascend from a rarity to the next; null at LR. */
export function ascendCost(from: Rarity): number | null {
  return ASCEND_COSTS[from];
}

/** Base-rarity stars shown under hero art: N/R 0, SR 1, SSR 2, UR 3, LR 4. Separate from evolution stars. */
export const RARITY_STARS: Record<Rarity, number> = { n: 0, r: 0, sr: 1, ssr: 2, ur: 3, lr: 4 } as Record<Rarity, number>;
export const rarityStars = (base: Rarity): number => RARITY_STARS[base] ?? 0;
