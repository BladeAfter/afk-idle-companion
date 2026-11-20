import type { CSSProperties } from "react";
import type { Rarity } from "@/game/heroes";
import { RARITY } from "@/game/core/rarity";

export const rarityVars = (r: Rarity) => ({ "--r": RARITY[r].color, "--r2": RARITY[r].accent }) as CSSProperties;

export function RarityBadge({ rarity, className = "" }: { rarity: Rarity; className?: string }) {
  return <span style={rarityVars(rarity)} className={`rarity-badge rounded-sm px-1 font-display text-[8px] font-black leading-[13px] tracking-wider text-panel-strong ${className}`}>{RARITY[rarity].label}</span>;
}
