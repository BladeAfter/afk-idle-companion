/** Compact number for HUD/cards: 1.2K, 3.4M, 5.6B. */
export const compact = (n: number) => {
  const v = Math.floor(n);
  return v >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : `${v}`;
};
