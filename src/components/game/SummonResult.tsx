import { useEffect, useRef, type CSSProperties } from "react";
import type { HeroDef } from "@/game/heroes";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { currentStars } from "@/game/core/stars";
import { useI18n } from "@/i18n";
import { GroundedArt } from "./battle/GroundedArt";
import { ImportedActor } from "./battle/ImportedActor";
import "./summon-result.css";
import { ClassBadge } from "./ClassBadge";

type Props = {
  heroes: HeroDef[];
  ascensions: Record<string, number>;
  starAscensions: Record<string, number>;
  onConfirm: () => void;
};

/** Presentation only. Rewards have already been delivered by the summon action. */
export function SummonResult({ heroes, ascensions, starAscensions, onConfirm }: Props) {
  const { t } = useI18n();
  const confirm = useRef<HTMLButtonElement>(null);
  const multiple = heroes.length > 1;
  const first = heroes[0]!;
  const rarity = currentRarity(first.rarity, ascensions[first.id] ?? 0);
  useEffect(() => {
    confirm.current?.focus({ preventScroll: true });
  }, []);

  const identity = (hero: HeroDef) => {
    const stars = currentStars(hero.stars, starAscensions[hero.id] ?? 0);
    const actualRarity = currentRarity(hero.rarity, ascensions[hero.id] ?? 0);
    return (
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
    );
  };

  const art = (hero: HeroDef, animate: boolean) => {
    const asset =
      hero.summonAsset ??
      hero.animationConfig.states.idle ??
      hero.battleAsset ??
      hero.portraitAsset;
    return (
      <div className="summon-reveal-actor" role="img" aria-label={hero.name}>
        <GroundedArt asset={asset}>
          {animate && hero.combatRig && asset === hero.battleAsset ? (
            <ImportedActor hero={hero} state="idle" />
          ) : (
            <img
              src={asset}
              alt=""
              loading={animate ? "eager" : "lazy"}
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
    );
  };

  return (
    <div className="reference-viewport">
      <main
        className="reference-stage summon-result-stage"
        data-rarity={rarity}
        role="dialog"
        aria-modal="true"
        aria-label={multiple ? t("summon.result") : t("summon.result_of", { name: first.name })}
      >
        <div className="summon-reveal-light" aria-hidden />
        <div className="summon-reveal-particles" aria-hidden>
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ "--particle": i } as CSSProperties} />
          ))}
        </div>
        {rarity === "lr" && !multiple && (
          <div className="summon-reveal-crystals" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </div>
        )}
        {multiple ? (
          <div className="summon-reveal-grid" role="list" aria-label={t("summon.result")}>
            {heroes.map((hero, i) => (
              <section
                role="listitem"
                key={`${hero.id}-${i}`}
                data-rarity={currentRarity(hero.rarity, ascensions[hero.id] ?? 0)}
              >
                {identity(hero)}
                {art(hero, false)}
              </section>
            ))}
          </div>
        ) : (
          <>
            {identity(first)}
            <div className="summon-reveal-contact" aria-hidden />
            {art(first, true)}
          </>
        )}
        <button ref={confirm} type="button" className="summon-reveal-confirm" onClick={onConfirm}>
          {t("summon.ok")}
        </button>
      </main>
    </div>
  );
}
