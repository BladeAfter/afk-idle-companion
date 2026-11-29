import { ElementIcon } from "../ElementIcon";
import type { HeroDef } from "@/game/heroes";
import { depthScale, fxColor } from "./arenaLayout";
import { ImportedActor } from "./ImportedActor";

export type UnitAnim = "idle" | "run" | "attack" | "skill" | "hit" | "death" | "victory";

/** Full-body unit anchored at its feet; state drives the animation class. */
export function BattleUnit({ hero, name = hero.name, side, x, y, anim, hpPct, moving }: {
  hero: HeroDef; name?: string; side: "ally" | "enemy"; x: number; y: number; anim: UnitAnim; hpPct: number; moving: boolean;
}) {
  const s = depthScale(y);
  const cls = anim === "death" ? "unit-dead" : anim === "hit" ? "unit-hit" : anim === "victory" ? "unit-win" : anim === "attack" || anim === "skill" ? "unit-cast" : "unit-idle";
  return (
    <div className="pointer-events-none absolute" data-anim-state={anim}
      style={{ left: `${x}%`, top: `${y}%`, width: `${10.5 * s}%`, transform: "translate(-50%, -100%)", zIndex: Math.round(y * 10),
        transition: moving ? "left 260ms cubic-bezier(.3,.7,.4,1), top 260ms cubic-bezier(.3,.7,.4,1)" : "left 300ms ease-in-out, top 300ms ease-in-out" }}>
      {anim !== "death" && (
        <div className="battle-unit-hp">
          <b>{hero.level}</b><ElementIcon element={hero.element} className="" />
          <span><span style={{ width: `${hpPct}%` }} /></span>
        </div>
      )}
      {/* soft shadow under the feet */}
      <div className="absolute bottom-[-3%] left-1/2 h-[9%] w-[70%] -translate-x-1/2 rounded-[50%] bg-panel-strong/55 blur-[3px]" />
      <div data-combat-body={hero.id + ":" + side} className={side === "enemy" && hero.universe !== "monsters" ? "-scale-x-100" : ""}>
        <div className={hero.combatRig && anim !== "death" ? "" : cls} style={anim === "idle" ? { animationDelay: `${(x * 37) % 1000}ms` } : undefined}>
          {hero.battleAsset
            ? hero.combatRig ? <ImportedActor hero={hero} state={anim} autoTransform /> : <img src={hero.battleAsset} alt={name} draggable={false} className="block w-full select-none" />
            : <div title="Battle sprite pending" className="aspect-[3/5] w-full rounded-t-full border-2 border-dashed border-gold-deep bg-panel/70" />}
        </div>
      </div>
    </div>
  );
}
