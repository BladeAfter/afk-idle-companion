// Temple-only bust portraits (generated from each hero's own art); battle/card art stays untouched.
const portraits = import.meta.glob("@/assets/heroes/temple/*.webp.asset.json", { eager: true, import: "default" }) as Record<string, { url: string }>;

export function templePortrait(heroId: string): string | undefined {
  return Object.entries(portraits).find(([path]) => path.endsWith(`/${heroId}.webp.asset.json`))?.[1].url;
}
