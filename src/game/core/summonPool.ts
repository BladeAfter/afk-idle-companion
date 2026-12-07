import { ALL_HEROES, type HeroDef, type Rarity } from "@/game/heroes";
import type { SummonMode } from "./economy";
import { currentRarity } from "./rarity";

// Source IDs 0–125 defined the rarity odds before the roster expansion.
const LAST_BASELINE_SOURCE_ID = 125;

/** Gold preserves its current eligible tiers; Gems only draw base SSR/UR/LR. */
export function summonPool(mode: SummonMode, ascensions: Record<string, number>) {
  return ALL_HEROES.filter(hero => {
    if (mode === "heroic") return hero.rarity === "ssr" || hero.rarity === "ur" || hero.rarity === "lr";
    const rarity = currentRarity(hero.rarity, ascensions[hero.id] ?? 0);
    return rarity === "n" || rarity === "r" || rarity === "sr";
  });
}

/** Keep the old rarity slots and distribute their weight across all eligible heroes of that tier. */
export function summonRoller(mode: SummonMode, ascensions: Record<string, number>) {
  const tiers = new Map<Rarity, { heroes: HeroDef[]; slots: number }>();
  const slots: { tier: { heroes: HeroDef[]; slots: number }; offset: number }[] = [];
  for (const hero of summonPool(mode, ascensions)) {
    const rarity = mode === "basic" ? currentRarity(hero.rarity, ascensions[hero.id] ?? 0) : hero.rarity;
    const tier = tiers.get(rarity) ?? { heroes: [], slots: 0 };
    tiers.set(rarity, tier);
    tier.heroes.push(hero);
    if ((hero.sourceId ?? Infinity) <= LAST_BASELINE_SOURCE_ID) {
      slots.push({ tier, offset: tier.slots++ });
    }
  }
  for (const tier of tiers.values()) {
    // Basic summons can contain a tier whose original heroes have all ascended.
    if (tier.slots === 0) {
      tier.slots = 1;
      slots.push({ tier, offset: 0 });
    }
  }
  if (!slots.length) return undefined;

  return (roll: number) => {
    const position = roll * slots.length;
    const index = Math.min(slots.length - 1, Math.floor(position));
    const { tier, offset } = slots[index]!;
    const heroIndex = Math.floor((offset + position - index) * tier.heroes.length / tier.slots);
    return tier.heroes[Math.min(tier.heroes.length - 1, heroIndex)]!;
  };
}
