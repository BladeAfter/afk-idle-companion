import { currentStars, starTier } from "@/game/core/stars";
import { useI18n } from "@/i18n";

/** Evolution stars only; rarity remains in the card frame and never changes here. */
export function HeroStars({ baseStars, ascension = 0, className = "" }: { baseStars: number; ascension?: number; className?: string }) {
  const { t } = useI18n();
  const stars = currentStars(baseStars, ascension);
  const tier = starTier(stars);
  const rows = stars > 5 ? [Math.ceil(stars / 2), Math.floor(stars / 2)] : [stars];
  return (
    <span className={`hero-evolution-stars ${className}`} data-stars={stars} data-classification={tier.name} aria-label={t("stars.label", {n:stars,tier:t(`stars.tier.${stars}`)})} style={{ color: tier.color }}>
      {rows.map((count, index) => <span key={index} aria-hidden>{"★".repeat(count)}</span>)}
    </span>
  );
}
