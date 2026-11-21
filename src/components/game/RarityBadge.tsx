import type { CSSProperties } from "react";
import type { Rarity } from "@/game/heroes";
import { RARITY } from "@/game/core/rarity";

export const rarityVars = (r: Rarity) => ({ "--r": RARITY[r].color, "--r2": RARITY[r].accent }) as CSSProperties;

/** The only rarity emblem rendered over a hero portrait. */
export function RarityBadge({ rarity, className = "" }: { rarity: Rarity; className?: string }) {
  return (
    <span
      data-testid="rarity-badge"
      data-rarity={rarity}
      aria-label={`Raridade ${RARITY[rarity].label}`}
      style={rarityVars(rarity)}
      className={`rarity-badge pointer-events-none z-20 flex aspect-[1.05/1] w-[20cqw] items-center justify-center text-center font-display text-[5cqw] font-black leading-none tracking-wide text-[var(--r2)] drop-shadow-lg ${className}`}
    >
      <span className="-translate-y-[0.2cqw]">{RARITY[rarity].label}</span>
    </span>
  );
}
