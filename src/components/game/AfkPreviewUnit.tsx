import type { HeroDef } from "@/game/heroes";
import { GroundedArt } from "./battle/GroundedArt";

/** Keeps the existing 1.8s preview keyframes; only the foot anchor/available scene changes. */
export function AfkPreviewUnit({
  hero,
  side,
  index,
}: {
  hero: HeroDef;
  side: "ally" | "enemy";
  index: number;
}) {
  const asset = hero.battleAsset ?? hero.portraitAsset;
  const left = side === "ally" ? ([13, 33][index] ?? 33) : ([59, 76, 91][index] ?? 76);
  return (
    <span className="afk-preview-unit" data-afk-unit={side} style={{ left: `${left}%` }}>
      <span className="afk-preview-shadow" aria-hidden />
      <GroundedArt asset={asset}>
        <span className="afk-preview-raw">
          <img
            src={asset}
            alt={hero.name}
            className={
              side === "ally"
                ? "is-ally"
                : hero.universe === "monsters"
                  ? "is-enemy is-monster"
                  : "is-enemy"
            }
            style={{ animationDelay: `${side === "ally" ? index * 0.9 : 0.45 + index * 0.6}s` }}
          />
        </span>
      </GroundedArt>
    </span>
  );
}
