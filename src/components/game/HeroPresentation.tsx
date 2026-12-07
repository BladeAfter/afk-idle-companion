import { useState, type CSSProperties } from "react";
import type { HeroDef, Rarity } from "@/game/heroes";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { currentStars } from "@/game/core/stars";
import { useI18n } from "@/i18n";
import { useGraphics } from "@/lib/graphics";
import { playUiClick } from "@/lib/audio";
import { GroundedArt } from "./battle/GroundedArt";
import { ImportedActor } from "./battle/ImportedActor";
import { ClassBadge } from "./ClassBadge";
import { PlayerAvatar } from "./PlayerAvatar";
import "./hero-presentation.css";

export type HeroPresentationItem = {
  hero: HeroDef;
  key?: string | undefined;
  ascension?: number | undefined;
  starAscension?: number | undefined;
  selected?: boolean | undefined;
  onSelect?: (() => void) | undefined;
};

const HIGH_RARITIES = new Set<Rarity>(["ssr", "ur", "lr"]);

/** Prominent single-hero showcase (1 hero only): full-body art/animation + large identity header. */
export function HeroLargeDisplay({
  hero,
  ascension = 0,
  starAscension = 0,
  animate = true,
}: {
  hero: HeroDef;
  ascension?: number;
  starAscension?: number;
  animate?: boolean;
}) {
  const { t } = useI18n();
  const { caps } = useGraphics();
  const stars = currentStars(hero.stars, starAscension);
  const actualRarity = currentRarity(hero.rarity, ascension);
  const asset =
    hero.summonAsset ??
    hero.animationConfig.states.idle ??
    hero.battleAsset ??
    hero.portraitAsset;

  return (
    <div className="hero-large-display" data-display="large" data-rarity={actualRarity}>
      <div className="summon-reveal-identity">
        <p className="summon-reveal-rarity">{RARITY[actualRarity].label}</p>
        <h1>{hero.name}</h1>
        <ClassBadge hero={hero} />
        <div className="summon-reveal-stars" aria-label={t("temple.n_stars_up", { n: stars })}>
          {Array.from({ length: stars }, (_, i) => (
            <span aria-hidden key={i} style={{ "--star-order": i } as CSSProperties}>
              ★
            </span>
          ))}
        </div>
      </div>
      <div className="summon-reveal-contact" aria-hidden />
      <div className="summon-reveal-actor" role="img" aria-label={hero.name}>
        <GroundedArt asset={asset}>
          {animate && caps.complexHeroAnim && hero.combatRig && asset === hero.battleAsset ? (
            <ImportedActor hero={hero} state="idle" />
          ) : (
            <img
              src={asset}
              alt=""
              loading="eager"
              decoding="async"
              onError={(event) => {
                const node = event.currentTarget;
                if (!node.dataset["fallback"]) {
                  node.dataset["fallback"] = "1";
                  node.src = hero.portraitAsset;
                }
              }}
            />
          )}
        </GroundedArt>
      </div>
    </div>
  );
}

/** Compact portrait card for displaying 2+ heroes together cleanly without full-body visual clutter. */
export function HeroCompactCard({
  hero,
  ascension = 0,
  starAscension = 0,
  selected = false,
  onSelect,
  role = "listitem",
}: {
  hero: HeroDef;
  ascension?: number;
  starAscension?: number;
  selected?: boolean;
  onSelect?: (() => void) | undefined;
  role?: "listitem" | undefined;
}) {
  const { t } = useI18n();
  const { caps } = useGraphics();
  const actualRarity = currentRarity(hero.rarity, ascension);
  const stars = currentStars(hero.stars, starAscension);
  const premiumGlow = caps.animatedGlows && HIGH_RARITIES.has(actualRarity);

  return (
    <article
      role={role}
      data-display="compact"
      data-rarity={actualRarity}
      data-selected={selected ? "true" : "false"}
      className={`hero-compact-card${selected ? " is-selected" : ""}${premiumGlow ? " has-glow" : ""}`}
      onClick={() => {
        if (onSelect) {
          playUiClick();
          onSelect();
        }
      }}
    >
      <div className="hcc-avatar-wrap">
        <PlayerAvatar hero={hero} size="md" decorative className="hcc-avatar" />
        <span className="hcc-rarity-badge">{RARITY[actualRarity].label}</span>
        <span className="hcc-stars-pill" aria-label={t("temple.n_stars_up", { n: stars })}>
          ★{stars}
        </span>
      </div>
      <div className="hcc-meta">
        <h2 className="hcc-name" title={hero.name}>{hero.name}</h2>
        <div className="hcc-class-wrap" onClick={(e) => e.stopPropagation()}>
          <ClassBadge hero={hero} />
        </div>
      </div>
    </article>
  );
}

export const HeroPortraitCard = HeroCompactCard;

/**
 * Smart hero presentation container:
 * - 1 hero -> HeroLargeDisplay (full-body featured showcase)
 * - 2+ heroes -> organized cosmic panel with responsive HeroCompactCard grid
 */
export function HeroGroupDisplay({
  heroes,
  ascensions = {},
  starAscensions = {},
  selectedIndex,
  onSelectIndex,
  ariaLabel,
}: {
  heroes: HeroDef[];
  ascensions?: Record<string, number>;
  starAscensions?: Record<string, number>;
  selectedIndex?: number | null | undefined;
  onSelectIndex?: ((index: number, hero: HeroDef) => void) | undefined;
  ariaLabel?: string | undefined;
}) {
  const [internalSelected, setInternalSelected] = useState<number | null>(null);
  const activeIdx = selectedIndex !== undefined ? selectedIndex : internalSelected;

  if (heroes.length === 0) return null;
  if (heroes.length === 1) {
    const hero = heroes[0]!;
    return (
      <HeroLargeDisplay
        hero={hero}
        ascension={ascensions[hero.id] ?? 0}
        starAscension={starAscensions[hero.id] ?? 0}
      />
    );
  }

  const dense = heroes.length >= 9;
  return (
    <div className="hero-group-panel" data-display="compact-group" data-count={heroes.length}>
      <div
        className={`hero-group-grid${dense ? " is-dense" : ""}`}
        role="list"
        aria-label={ariaLabel}
      >
        {heroes.map((hero, idx) => (
          <HeroCompactCard
            key={`${hero.id}-${idx}`}
            hero={hero}
            ascension={ascensions[hero.id] ?? 0}
            starAscension={starAscensions[hero.id] ?? 0}
            selected={activeIdx === idx}
            onSelect={() => {
              setInternalSelected(idx);
              onSelectIndex?.(idx, hero);
            }}
          />
        ))}
      </div>
    </div>
  );
}