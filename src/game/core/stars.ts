export const MAX_HERO_STARS = 10;

export interface StarTier {
  stars: number;
  name: string;
  color: string;
  accent: string;
}

/** Evolution stars are independent from the N–LR gacha rarity. */
export const STAR_TIERS: readonly StarTier[] = [
  { stars: 1, name: "Comum", color: "var(--star-common)", accent: "var(--star-common)" },
  { stars: 2, name: "Incomum", color: "var(--star-uncommon)", accent: "var(--star-uncommon)" },
  { stars: 3, name: "Raro", color: "var(--star-rare)", accent: "var(--star-rare)" },
  { stars: 4, name: "Épico", color: "var(--star-epic)", accent: "var(--star-epic)" },
  { stars: 5, name: "Lendário", color: "var(--star-legendary)", accent: "var(--star-legendary)" },
  { stars: 6, name: "Mítico", color: "var(--star-mythic)", accent: "var(--star-mythic)" },
  { stars: 7, name: "Ascendido", color: "var(--star-ascended)", accent: "var(--gold-soft)" },
  { stars: 8, name: "Celestial", color: "var(--star-celestial)", accent: "var(--star-celestial)" },
  { stars: 9, name: "Divino", color: "var(--star-divine)", accent: "var(--star-celestial)" },
  { stars: 10, name: "Supremo", color: "var(--star-supreme)", accent: "var(--star-mythic)" },
] as const;

export const STAR_STAT_MULTIPLIERS = [1, 1.2, 1.5, 2, 2.5, 3.2, 4, 5, 6.5, 8] as const;
export const STAR_ASCENSION_COSTS = [
  { from: 1, fragments: 10, gold: 1_000 },
  { from: 2, fragments: 20, gold: 3_000 },
  { from: 3, fragments: 40, gold: 8_000 },
  { from: 4, fragments: 60, gold: 15_000 },
  { from: 5, fragments: 100, gold: 30_000 },
  { from: 6, fragments: 150, gold: 60_000 },
  { from: 7, fragments: 220, gold: 100_000 },
  { from: 8, fragments: 350, gold: 180_000 },
  { from: 9, fragments: 500, gold: 300_000 },
] as const;

export interface HeroStarStats {
  stars: number;
  level: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  power: number;
}

export interface AscensionHistoryEntry {
  id: string;
  heroId: string;
  fromStars: number;
  toStars: number;
  fragments: number;
  gold: number;
  at: number;
}

export const clampStars = (stars: number) => Math.min(MAX_HERO_STARS, Math.max(1, Math.floor(stars)));
export const currentStars = (baseStars: number, ascensions = 0) => clampStars(baseStars + Math.max(0, Math.floor(ascensions)));
export const starTier = (stars: number): StarTier => STAR_TIERS[clampStars(stars) - 1]!;
export const starMultiplier = (stars: number) => STAR_STAT_MULTIPLIERS[clampStars(stars) - 1]!;
/** Speed grows only 2% per star, capped at +18%, to preserve turn-order balance. */
export const starSpeedMultiplier = (stars: number) => 1 + (clampStars(stars) - 1) * 0.02;
export const starAscensionCost = (fromStars: number) => STAR_ASCENSION_COSTS.find((cost) => cost.from === clampStars(fromStars)) ?? null;
