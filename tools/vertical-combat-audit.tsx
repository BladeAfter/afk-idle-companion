import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ALL_HEROES, heroById } from "../src/game/heroes";
import { REGULARS } from "../src/game/core/monsters";
import { BattleUnit } from "../src/components/game/battle/BattleUnit";
import { CombatHealthBars } from "../src/components/game/battle/CombatHealthBars";
import {
  CombatSpriteEffects,
  type CombatSpriteFx,
} from "../src/components/game/battle/CombatSpriteEffects";
import {
  actorGeometry,
  meleeApproach,
  percent,
} from "../src/components/game/battle/combatGeometry";
import { slotPos } from "../src/components/game/battle/arenaLayout";
import type { PhaserCast, PhaserUnit } from "../src/components/game/battle/PhaserSpecials";
import scene from "../src/assets/battle/scenes/scene-01.webp";
import "../src/styles.css";
import "../src/styles/vertical-core.css";
import "../src/components/game/battle/portrait-battle.css";

type Runtime = {
  cast: (cast: PhaserCast) => Promise<unknown>;
  getState: () => unknown;
  destroy: () => void;
};
const apiWindow = window as unknown as {
  CloverDragonBallRuntime: {
    createBattleRuntime: (host: HTMLElement, units: PhaserUnit[]) => Promise<Runtime>;
  };
  verticalAudit: Record<string, unknown>;
};
const specials = ALL_HEROES.filter((h) => h.specialId);
const units: PhaserUnit[] = [
  ...specials.map((h) => ({
    id: h.id + ":ally",
    asset: h.battleAsset!,
    width: 8,
    flip: false,
    form:
      h.specialId === "goku"
        ? ("goku" as const)
        : h.specialId === "vegeta"
          ? ("vegeta" as const)
          : undefined,
  })),
  { id: "enemy-0", asset: REGULARS[2]!.battleAsset!, width: 8, flip: false },
  { id: "enemy-1", asset: REGULARS[2]!.battleAsset!, width: 8, flip: false },
];
const tick = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
export function Preview() {
  const [selected, select] = useState("db-goku");
  const [effects, setEffects] = useState<CombatSpriteFx[]>([]);
  const [moving, move] = useState<{ x: number; y: number } | null>(null);
  const field = useRef<HTMLElement>(null),
    host = useRef<HTMLDivElement>(null);
  const hero = heroById(selected)!;
  const actors = [
    { id: hero.id + ":ally", hero, side: "ally" as const, slot: 0 },
    ...["bc-noelle", "bc-yuno", "bc-magna", "bc-luck"].map((id, i) => ({
      id: "ally-" + (i + 1),
      hero: heroById(id)!,
      side: "ally" as const,
      slot: i + 1,
    })),
    ...Array.from({ length: 5 }, (_, i) => ({
      id: "enemy-" + i,
      hero: REGULARS[2]!,
      side: "enemy" as const,
      slot: i,
    })),
  ];
  useEffect(() => {
    let runtime: Runtime | undefined,
      disposed = false;
    const script = document.createElement("script");
    script.type = "module";
    script.src = "/combat/phaser/battle-runtime.mjs?v=portrait-audit-4";
    script.onload = () => {
      void apiWindow.CloverDragonBallRuntime.createBattleRuntime(host.current!, units).then(
        (instance) => {
          if (disposed) {
            instance.destroy();
            return;
          }
          runtime = instance;
          apiWindow.verticalAudit = {
            ready: true,
            specials: specials.map((h) => h.specialId),
            state: () => instance.getState(),
            special: async (id: string, variant = "default") => {
              const h = specials.find((h) => h.specialId === id)!;
              select(h.id);
              await tick();
              return instance.cast({
                id: Date.now(),
                special: id,
                variant,
                casterId: h.id + ":ally",
                targetId: "enemy-1",
                x: 37,
                y: 60,
                tx: 63,
                ty: 74,
                duration: 900,
              });
            },
            generic: (kind: CombatSpriteFx["kind"], enemy = false) => {
              const id = enemy ? "enemy-1" : "ally-1",
                targetId = enemy ? "ally-1" : "enemy-1";
              setEffects([
                {
                  id: Date.now(),
                  kind,
                  casterId: id,
                  targetId,
                  element: "Water",
                  x: 0,
                  y: 0,
                  color: "white",
                  big: true,
                  travelMs: 369,
                },
              ]);
            },
            melee: () => {
              const a = actorGeometry(field.current!, "ally-4")!,
                b = actorGeometry(field.current!, "enemy-1")!,
                box = field.current!.getBoundingClientRect();
              move(percent(meleeApproach(a, b, box), box));
              setTimeout(() => move(null), 600);
            },
            area: () =>
              setEffects(
                [0, 1, 2, 3, 4].map((i) => ({
                  id: Date.now() + i,
                  kind: "burst",
                  targetId: "enemy-" + i,
                  element: "Fire",
                  x: 0,
                  y: 0,
                  color: "white",
                  big: true,
                })),
              ),
            heal: () =>
              setEffects([
                {
                  id: Date.now(),
                  kind: "burst",
                  targetId: "ally-1",
                  element: "Nature",
                  x: 0,
                  y: 0,
                  color: "white",
                  big: true,
                },
              ]),
          };
        },
      );
    };
    document.head.append(script);
    return () => {
      disposed = true;
      runtime?.destroy();
      script.remove();
    };
  }, []);
  return (
    <div className="reference-viewport">
      <main className="reference-stage" data-battle-layout="portrait">
        <section ref={field} data-phaser-battle className="battle-arena-view">
          <img
            src={scene}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
          {actors.map((a) => {
            const p = a.id === "ally-4" && moving ? moving : slotPos(a.side, a.slot, "portrait");
            return (
              <BattleUnit
                key={a.id}
                combatId={a.id}
                hero={a.hero}
                side={a.side}
                {...p}
                hpPct={100}
                anim={a.id === "ally-4" && moving ? "run" : "idle"}
                moving={!!moving}
                externalHealthBars
              />
            );
          })}
          <div
            ref={host}
            style={{ position: "absolute", inset: 0, zIndex: 1900, pointerEvents: "none" }}
          />
          <CombatSpriteEffects effects={effects} />
          <CombatHealthBars units={actors.map((a) => ({ ...a, hpPct: 100 }))} />
        </section>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
