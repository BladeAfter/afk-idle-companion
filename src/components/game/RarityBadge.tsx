import type { CSSProperties } from "react";
import type { Rarity } from "@/game/heroes";
import { RARITY } from "@/game/core/rarity";
import crest from "@/assets/ui/rarity-crest.webp";

export const rarityVars = (r: Rarity) => ({ "--r": RARITY[r].color, "--r2": RARITY[r].accent }) as CSSProperties;

/** One painted crest with one live rarity label; portraits never supply a second badge. */
export function RarityBadge({ rarity, className = "" }: { rarity: Rarity; className?: string }) {
  return (
    <span
      data-testid="rarity-badge"
      data-rarity={rarity}
      aria-label={`Raridade ${RARITY[rarity].label}`}
      style={rarityVars(rarity)}
      className={`pointer-events-none z-20 flex aspect-[1.35/1] w-[28cqw] items-center justify-center text-center ${className}`}
    >
      <img src={crest} alt="" aria-hidden className="absolute inset-0 h-full w-full object-contain drop-shadow-lg" />
      <span className="relative -translate-y-[0.25cqw] font-display text-[6.5cqw] font-black leading-none text-gold-soft text-shadow-game">{RARITY[rarity].label}</span>
    </span>
  );
}
