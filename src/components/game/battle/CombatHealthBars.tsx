import { useEffect, useRef } from "react";
import type { HeroDef } from "@/game/heroes";
import { ElementIcon } from "../ElementIcon";
import { actorGeometry } from "./combatGeometry";

/** One overlay/RAF for all units. HP is independent of actor depth and remains above VFX. */
export function CombatHealthBars({
  units,
}: {
  units: { id: string; hero: HeroDef; hpPct: number; shieldPct?: number }[];
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current,
      field = node?.parentElement;
    if (!node || !field) return;
    let frame = 0;
    const follow = () => {
      for (const hp of node.querySelectorAll<HTMLElement>("[data-combat-hp]")) {
        const actor = actorGeometry(field, hp.dataset["combatHp"]!);
        if (!actor) continue;
        if (hp.dataset["phaserHeight"]) {
          const bounds = field.getBoundingClientRect();
          actor.feet.x = Number(hp.dataset["phaserX"]) * bounds.width;
          actor.feet.y = Number(hp.dataset["phaserY"]) * bounds.height;
          actor.height = Number(hp.dataset["phaserHeight"]) * bounds.width;
        }
        hp.style.left = `${actor.feet.x}px`;
        hp.style.top = `${actor.feet.y - actor.height * (1.04 + (actor.flying ? 0.11 : 0))}px`;
        hp.style.width = `${actor.height * 0.8}px`;
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [units]);
  return (
    <div
      ref={root}
      data-combat-health-layer
      style={{ position: "absolute", inset: 0, zIndex: 2300, pointerEvents: "none" }}
    >
      {units
        .filter((u) => u.hpPct > 0)
        .map((u) => (
          <div
            key={u.id}
            data-combat-hp={u.id}
            className="battle-unit-hp"
            style={{ bottom: "auto" }}
          >
            <b>{u.hero.level}</b>
            <ElementIcon element={u.hero.element} className="" />
            <span className="battle-health-track">
              <span style={{ width: `${u.hpPct}%` }} />
              {!!u.shieldPct && <i className="battle-unit-shield" style={{ width: `${u.shieldPct}%` }} />}
            </span>
          </div>
        ))}
    </div>
  );
}
