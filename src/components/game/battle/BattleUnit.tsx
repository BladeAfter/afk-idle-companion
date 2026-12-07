import { ElementIcon } from "../ElementIcon";
import type { HeroDef } from "@/game/heroes";
import { depthScale } from "./arenaLayout";
import { ImportedActor } from "./ImportedActor";
import { GroundedArt } from "./GroundedArt";
import { spriteFootprint } from "./spriteFootprint";
import { useGraphics } from "@/lib/graphics";
export type UnitAnim = "idle" | "run" | "attack" | "skill" | "hit" | "death" | "victory";
/** Position is always the ground contact, independent of alpha padding or animation state. */
export function BattleUnit({
  hero,
  name = hero.name,
  side,
  x,
  y,
  anim,
  hpPct,
  moving,
  moveDuration = 260,
  combatId,
  externalHealthBars = false,
  bossPhase = 1,
}: {
  hero: HeroDef;
  name?: string;
  side: "ally" | "enemy";
  x: number;
  y: number;
  anim: UnitAnim;
  hpPct: number;
  moving: boolean;
  moveDuration?: number;
  combatId?: string;
  externalHealthBars?: boolean;
  bossPhase?: number;
}) {
  const { caps } = useGraphics();
  const size = 14.5 * depthScale(y) * (hero.bossProfile ? 1.2 : 1),
    flying = spriteFootprint(hero.battleAsset).flying;
  const cls =
    anim === "death"
      ? "unit-dead"
      : anim === "hit"
        ? "unit-hit"
        : anim === "victory"
          ? "unit-win"
          : anim === "attack" || anim === "skill"
            ? "unit-cast"
            : flying
              ? "unit-idle"
              : "";
  const id = combatId ?? hero.id + ":" + side;
  const activeAttack = anim === "attack" || anim === "skill" || moving;
  const depthZ =
    anim === "death"
      ? Math.max(10, Math.round(y * 10) - 200)
      : Math.round(y * 10) + (activeAttack ? 500 : 0);
  return (
    <div
      data-combat-unit={id}
      data-foot-x={x}
      data-foot-y={y}
      data-anim-state={anim}
      data-boss-phase={hero.bossProfile ? bossPhase : undefined}
      style={{
        position: "absolute",
        pointerEvents: "none",
        left: `${x}%`,
        top: `${y}%`,
        height: `calc(${size}% * var(--battle-unit-scale, 1))`,
        width: "auto",
        aspectRatio: "1",
        transform: "translate(-50%,-100%)",
        zIndex: depthZ,
        overflow: "visible",
        transition: moving
          ? `left ${moveDuration}ms cubic-bezier(.3,.7,.4,1), top ${moveDuration}ms cubic-bezier(.3,.7,.4,1)`
          : `left ${moveDuration}ms ease-in-out, top ${moveDuration}ms ease-in-out`,
      }}
    >
      {!externalHealthBars && anim !== "death" && (
        <div
          className="battle-unit-hp"
          style={{ top: "auto", bottom: flying ? "115%" : "104%", width: "80%", left: "50%" }}
        >
          <b>{hero.level}</b>
          <ElementIcon element={hero.element} className="" />
          <span>
            <span style={{ width: `${hpPct}%` }} />
          </span>
        </div>
      )}
      {caps.dynamicShadows && <div
        data-combat-shadow={id}
        aria-hidden
        style={{
          position: "absolute",
          bottom: "-4%",
          left: "50%",
          transform: "translateX(-50%)",
          width: flying ? "48%" : "65%",
          height: "8%",
          borderRadius: "50%",
          background: "rgba(8,12,16,.36)",
          filter: "blur(1px)",
          opacity: flying ? 0.5 : 1,
        }}
      />}
      <div
        data-combat-body={id}
        style={{
          position: "absolute",
          inset: 0,
          overflow: "visible",
          transform: side === "enemy" && hero.universe !== "monsters" ? "scaleX(-1)" : undefined,
        }}
      >
        <div
          className={cls}
          style={{ position: "absolute", inset: 0, overflow: "visible", transformOrigin: "50% 100%" }}
        >
          {hero.battleAsset ? (
            hero.combatRig && caps.complexHeroAnim ? (
              <ImportedActor hero={hero} state={anim} autoTransform grounded />
            ) : (
              <GroundedArt asset={hero.battleAsset}>
                <img
                  src={hero.battleAsset}
                  alt=""
                  aria-label={name}
                  draggable={false}
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset["fallback"]) {
                      img.style.visibility = "hidden";
                      return;
                    }
                    img.dataset["fallback"] = "1";
                    img.src = hero.portraitAsset;
                  }}
                  style={{ display: "block", width: "100%", height: "100%" }}
                />
              </GroundedArt>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
