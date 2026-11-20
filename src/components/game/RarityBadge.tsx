import type { CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import { Castle, Copy, Droplets, Flame, Flower2, Gem, Hourglass, Moon, Orbit, Scissors, Shield, Sparkles, Sword, Swords, TreeDeciduous, Waypoints, Wind, Zap } from "lucide-react";
import type { Rarity } from "@/game/heroes";
import { RARITY } from "@/game/core/rarity";

export const rarityVars = (r: Rarity) => ({ "--r": RARITY[r].color, "--r2": RARITY[r].accent }) as CSSProperties;

export function RarityBadge({ rarity, className = "" }: { rarity: Rarity; className?: string }) {
  return <span style={rarityVars(rarity)} className={`rarity-badge rounded-sm px-1 font-display text-[8px] font-black leading-[13px] tracking-wider text-panel-strong ${className}`}>{RARITY[rarity].label}</span>;
}

const ELEMENT_ICONS: [string, LucideIcon][] = [
  ["anti", Swords], ["fire", Flame], ["water", Droplets], ["wind", Wind], ["lightning", Zap],
  ["dark", Moon], ["light", Sparkles], ["time", Hourglass], ["tree", TreeDeciduous], ["briar", Flower2],
  ["sword", Sword], ["slash", Scissors], ["trap", Shield], ["spatial", Orbit], ["mirror", Copy],
  ["thread", Waypoints], ["recomb", Castle],
];

/** Universal element icons; unknown elements from future collections use a gem. */
export function ElementIcon({ element, className = "h-3 w-3" }: { element: string; className?: string }) {
  const Icon = ELEMENT_ICONS.find(([key]) => element.toLowerCase().includes(key))?.[1] ?? Gem;
  return <Icon aria-hidden className={className} strokeWidth={1.8} />;
}
