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
  const delay = `${side === "ally" ? index * 0.9 : 0.45 + index * 0.6}s`;
  const motionClass =
    side === "ally"
      ? "afk-preview-motion is-ally"
      : hero.universe === "monsters"
        ? "afk-preview-motion is-enemy is-monster"
        : "afk-preview-motion is-enemy";
  return (
    <span
      className={`afk-preview-unit${side === "ally" ? " is-ally" : " is-enemy"}`}
      data-afk-unit={side}
      style={{ left: `${left}%`, zIndex: side === "ally" ? 15 + index : 5 + index, animationDelay: side === "ally" ? delay : undefined }}
    >
      <span className="afk-preview-shadow" aria-hidden />
      <span className={motionClass} style={{ animationDelay: delay }}>
        <GroundedArt asset={asset}>
          <span className="afk-preview-raw">
            <img src={asset} alt={hero.name} />
          </span>
        </GroundedArt>
      </span>
    </span>
  );
}
