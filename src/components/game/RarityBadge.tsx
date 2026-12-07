import type { CSSProperties } from "react";
import type { Rarity } from "@/game/heroes";
import { RARITY } from "@/game/core/rarity";
import { useI18n } from "@/i18n";
import "./hero-insignia.css";

export const rarityVars = (r: Rarity) => ({ "--r": RARITY[r].color, "--r2": RARITY[r].accent }) as CSSProperties;

/** One understated live label; rarity never recolors the hero artwork. */
export function RarityBadge({ rarity, className = "" }: { rarity: Rarity; className?: string }) {
  const { t } = useI18n();
  return (
    <span
      data-rarity={rarity}
      aria-label={`${t("inventory.rarity")} ${RARITY[rarity].label}`}
      style={rarityVars(rarity)}
      className={`hero-rarity-badge ${className}`}
    >
      <span>{RARITY[rarity].label}</span>
    </span>
  );
}
