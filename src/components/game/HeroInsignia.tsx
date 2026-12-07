import type { HeroDef } from "@/game/heroes";
import { currentRarity, rarityStars } from "@/game/core/rarity";
import { useGame } from "@/game/core/store";
import { RarityBadge } from "./RarityBadge";
import { currentStars } from "@/game/core/stars";
import "./hero-insignia.css";

/** Presentation only: bottom stars = base rarity; evolution shows in a separate chip. */
export function HeroInsignia({ hero, ascension = 0, starAscension = 0 }: {
  hero: HeroDef;
  ascension?: number;
  starAscension?: number;
}) {
  return <>
    <RarityBadge rarity={currentRarity(hero.rarity, ascension)} className="hero-image-rarity" />
    {rarityStars(hero.rarity) > 0 && <span className="hero-image-stars hero-rarity-stars" data-rarity-stars={rarityStars(hero.rarity)} aria-hidden><span>{"★".repeat(rarityStars(hero.rarity))}</span></span>}
    {starAscension > 0 && <span className="hero-evolution-chip" aria-hidden>✦{currentStars(hero.stars, starAscension)}</span>}
  </>;
}

/** Non-interactive art for shop/inventory fragments, using the player's existing progress. */
export function HeroArtFrame({ hero, className = "", fullBody = false, src }: {
  hero: HeroDef;
  className?: string;
  fullBody?: boolean;
  src?: string;
}) {
  const g = useGame();
  return <span className={`hero-art-frame${fullBody ? " is-full-body" : ""} ${className}`}>
    <img src={src ?? (fullBody ? hero.portraitAsset : hero.portrait_image ?? hero.portraitAsset)} alt={hero.name} loading="lazy" decoding="async" />
    <HeroInsignia hero={hero} ascension={g.ascend[hero.id] ?? 0} starAscension={g.starAscend[hero.id] ?? 0} />
  </span>;
}