import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { BattleUnit, type UnitAnim } from "../src/components/game/battle/BattleUnit";
import { slotPos } from "../src/components/game/battle/arenaLayout";
import { ALL_HEROES, type HeroDef } from "../src/game/heroes";
import { REGULARS } from "../src/game/core/monsters";
import scene from "../src/assets/battle/scenes/scene-01.webp";
import "../src/styles.css";
const allies = [106, 108, 120, 111, 112].map((id) => ALL_HEROES.find((h) => h.sourceId === id)!);
const enemies: HeroDef[] = [
  REGULARS[60]!,
  REGULARS[25]!,
  REGULARS[45]!,
  REGULARS[62]!,
  REGULARS[80]!,
];
if (new URLSearchParams(location.search).has("mirror"))
  enemies[4] = ALL_HEROES.find((h) => h.sourceId === 107)!;
function Preview() {
  const [state, setState] = useState<UnitAnim>("idle");
  return (
    <div className="reference-viewport">
      <div style={{ position: "fixed", top: 0, zIndex: 9999 }}>
        <button onClick={() => setState(state === "idle" ? "attack" : "idle")}>Animation</button>
      </div>
      <main className="reference-stage" style={{ margin: "auto" }}>
        <section className="battle-arena-view">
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
          {(
            [
              ["ally", allies],
              ["enemy", enemies],
            ] as const
          ).flatMap(([side, team]) =>
            team.map((hero, i) => {
              const p = slotPos(side, i);
              return (
                <BattleUnit
                  key={hero.id + side}
                  hero={hero}
                  side={side}
                  x={p.x}
                  y={p.y}
                  anim={state}
                  hpPct={100}
                  moving={false}
                />
              );
            }),
          )}
        </section>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
