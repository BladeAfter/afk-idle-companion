/** Fortuna wheel — prizes, odds and milestones approved by the player (see project memory). Pure + testable. */
export const FORTUNE_COST_1 = 10_000;
export const FORTUNE_COST_10 = 85_000;
export type FortunePrize =
  | { kind: "hero"; rarity: "ssr" }
  | { kind: "shards"; rarity: "ssr" | "sr"; amount: number }
  | { kind: "gear"; amount: 1 }
  | { kind: "gold" | "exp" | "energy"; amount: number };
export interface FortuneSlot { id: string; label: string; chance: number; prize: FortunePrize }
export const FORTUNE_SLOTS: FortuneSlot[] = [
  { id: "hero-ssr", label: "Herói SSR", chance: 1, prize: { kind: "hero", rarity: "ssr" } },
  { id: "shards-ssr", label: "Fragmentos SSR x30", chance: 4, prize: { kind: "shards", rarity: "ssr", amount: 30 } },
  { id: "shards-sr", label: "Fragmentos SR x50", chance: 10, prize: { kind: "shards", rarity: "sr", amount: 50 } },
  { id: "gear", label: "Baú de equipamento", chance: 5, prize: { kind: "gear", amount: 1 } },
  { id: "gold-500k", label: "Ouro x500.000", chance: 15, prize: { kind: "gold", amount: 500_000 } },
  { id: "exp", label: "EXP x20.000", chance: 20, prize: { kind: "exp", amount: 20_000 } },
  { id: "energy", label: "Energia x60", chance: 15, prize: { kind: "energy", amount: 60 } },
  { id: "gold-100k", label: "Ouro x100.000", chance: 30, prize: { kind: "gold", amount: 100_000 } },
];
export const FORTUNE_MILESTONES: { spins: number; label: string; prize: FortunePrize }[] = [
  { spins: 10, label: "Ouro x200.000", prize: { kind: "gold", amount: 200_000 } },
  { spins: 30, label: "Fragmentos SR x50", prize: { kind: "shards", rarity: "sr", amount: 50 } },
  { spins: 50, label: "Fragmentos SSR x30", prize: { kind: "shards", rarity: "ssr", amount: 30 } },
  { spins: 100, label: "Herói SSR", prize: { kind: "hero", rarity: "ssr" } },
];
export const fortuneCost = (count: 1 | 10) => (count === 10 ? FORTUNE_COST_10 : FORTUNE_COST_1);
/** r in [0,1) → slot index by cumulative chance. */
export function pickFortuneSlot(r: number): number {
  let acc = 0; const x = r * 100;
  for (let i = 0; i < FORTUNE_SLOTS.length; i++) { acc += FORTUNE_SLOTS[i]!.chance; if (x < acc) return i; }
  return FORTUNE_SLOTS.length - 1;
}
/** Milestones newly reached when going from `before` to `after` spins. */
export const reachedMilestones = (before: number, after: number) => FORTUNE_MILESTONES.filter((m) => m.spins > before && m.spins <= after);
