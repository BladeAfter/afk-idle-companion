import type { HeroDef } from "@/game/heroes";
import { currentRarity } from "@/game/core/rarity";
import { useGame } from "@/game/core/store";
import { RarityBadge } from "./RarityBadge";
import { HeroStars } from "./HeroStars";
import "./hero-insignia.css";

/** Presentation only: never infer stars from rarity or change the save. */
export function HeroInsignia({ hero, ascension = 0, starAscension = 0 }: {
  hero: HeroDef;
  ascension?: number;
  starAscension?: number;
}) {
  return <>
    <RarityBadge rarity={currentRarity(hero.rarity, ascension)} className="hero-image-rarity" />
    <HeroStars baseStars={hero.stars} ascension={starAscension} className="hero-image-stars" />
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