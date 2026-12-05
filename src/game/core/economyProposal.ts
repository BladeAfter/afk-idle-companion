/** Audit-only configuration. Never import this into live economy or server purchase/ascension handlers. */
export const ECONOMY_PROPOSAL = {
  active: false,
  stars: [
    { from: 1, materials: 20, gold: 20_000 }, { from: 2, materials: 30, gold: 40_000 },
    { from: 3, materials: 50, gold: 75_000 }, { from: 4, materials: 75, gold: 125_000 },
    { from: 5, materials: 100, gold: 200_000 }, { from: 6, materials: 150, gold: 300_000 },
    { from: 7, materials: 220, gold: 450_000 }, { from: 8, materials: 300, gold: 675_000 },
    { from: 9, materials: 400, gold: 1_000_000 },
  ],
  goldOffers: [{ gems: 100, gold: 100_000 }, { gems: 1000, gold: 1_000_000 }, { gems: 10_000, gold: 10_000_000 }],
  basicSummon: { singleGold: 100_000, tenGold: 800_000 },
  dailyGold: { beginner: 150_000, intermediate: 450_000, advanced: 1_000_000 },
  spendingTargets: { temple: .25, heroLevels: .30, equipment: .25, basicSummon: .15, other: .05 },
  gemsPerTon: 10_000,
} as const;