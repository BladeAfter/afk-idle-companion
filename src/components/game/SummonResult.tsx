import { useEffect, useRef, type CSSProperties } from "react";
import type { HeroDef } from "@/game/heroes";
import { currentRarity } from "@/game/core/rarity";
import { useI18n } from "@/i18n";
import { useGraphics } from "@/lib/graphics";
import { HeroGroupDisplay } from "./HeroPresentation";
import "./summon-result.css";

type Props = {
  heroes: HeroDef[];
  ascensions: Record<string, number>;
  starAscensions: Record<string, number>;
  onConfirm: () => void;
};

/** Presentation only. Rewards have already been delivered by the summon action. */
export function SummonResult({ heroes, ascensions, starAscensions, onConfirm }: Props) {
  const { t } = useI18n();
  const { caps } = useGraphics();
  const confirm = useRef<HTMLButtonElement>(null);
  const multiple = heroes.length > 1;
  const first = heroes[0]!;
  const rarity = currentRarity(first.rarity, ascensions[first.id] ?? 0);
  useEffect(() => {
    confirm.current?.focus({ preventScroll: true });
  }, []);
  const particleCount = caps.particles === "none" ? 0 : caps.particles === "reduced" ? 6 : 18;

  return (
    <div className="reference-viewport">
      <main
        className="reference-stage summon-result-stage"
        data-rarity={rarity}
        role="dialog"
        aria-modal="true"
        aria-label={multiple ? t("summon.result") : t("summon.result_of", { name: first.name })}
      >
        {caps.lighting && <div className="summon-reveal-light" aria-hidden />}
        {particleCount > 0 && !multiple && (
          <div className="summon-reveal-particles" aria-hidden>
            {Array.from({ length: particleCount }, (_, i) => (
              <i key={i} style={{ "--particle": i } as CSSProperties} />
            ))}
          </div>
        )}
        {rarity === "lr" && !multiple && caps.animatedGlows && (
          <div className="summon-reveal-crystals" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </div>
        )}
        <HeroGroupDisplay
          heroes={heroes}
          ascensions={ascensions}
          starAscensions={starAscensions}
          ariaLabel={t("summon.result")}
        />
        <button ref={confirm} type="button" className="summon-reveal-confirm" onClick={onConfirm}>
          {t("summon.ok")}
        </button>
      </main>
    </div>
  );
}
