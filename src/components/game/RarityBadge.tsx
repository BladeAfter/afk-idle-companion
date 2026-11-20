import type { CSSProperties } from "react";
import type { Rarity } from "@/game/heroes";
import { RARITY } from "@/game/core/rarity";

export const rarityVars = (r: Rarity) => ({ "--r": RARITY[r].color, "--r2": RARITY[r].accent }) as CSSProperties;

export function RarityBadge({ rarity, className = "" }: { rarity: Rarity; className?: string }) {
  return <span style={rarityVars(rarity)} className={`rarity-badge rounded-sm px-1 font-display text-[8px] font-black leading-[13px] tracking-wider text-panel-strong ${className}`}>{RARITY[rarity].label}</span>;
}

const ELEMENT_ICON: [string, string][] = [["anti", "⚔"], ["fire", "🔥"], ["water", "💧"], ["wind", "🌀"], ["lightning", "⚡"], ["dark", "🌙"], ["light", "✦"], ["time", "⏳"], ["tree", "🌿"], ["briar", "🌹"], ["sword", "🗡"], ["slash", "🗡"], ["trap", "🕸"], ["spatial", "🌀"], ["mirror", "🪞"], ["thread", "🧵"], ["recomb", "🏰"]];
/** Element → icon; unknown elements from future collections get a generic orb. */
export const elementIcon = (el: string) => ELEMENT_ICON.find(([k]) => el.toLowerCase().includes(k))?.[1] ?? "🔮";
