import React from "react";
import { createRoot } from "react-dom/client";
import { BattleView } from "../src/components/game/BattleView";
import { heroById } from "../src/game/heroes";
import { REGULARS, BOSS_LIST } from "../src/game/core/monsters";
import { makeUnit, type BattleResult, type BattleEvent } from "../src/game/core/battle";
import scene from "../src/assets/battle/scenes/scene-01.webp";
import "../src/styles.css";
const allies = [heroById("db-goku")!, heroById("bc-asta")!, heroById("bc-noelle")!],
  enemies = [REGULARS[2]!, BOSS_LIST[0]!, REGULARS[1]!];
const units = [
  ...allies.map((h, i) => makeUnit(h, "ally", i, 1)),
  ...enemies.map((h, i) => makeUnit(h, "enemy", i, 1)),
];
const event = (attacker: string, target: string, kind: BattleEvent["kind"]): BattleEvent => ({
  attacker,
  target,
  kind,
  damage: 1,
  targetHp: units.find((u) => u.uid === target)!.maxHp - 1,
  attack: 100,
  defense: 100,
  multiplier: 1,
});
const result: BattleResult = {
  units,
  win: true,
  events: [
    event("ally-0", "enemy-0", "skill"),
    event("enemy-0", "ally-0", "skill"),
    event("ally-0", "enemy-0", "ultimate"),
    event("enemy-1", "ally-1", "ultimate"),
    event("ally-1", "enemy-2", "skill"),
  ],
};
createRoot(document.getElementById("root")!).render(
  <div className="reference-viewport">
    <BattleView
      setup={{
        allies,
        enemies,
        enemyScale: 1,
        seed: 1,
        title: "Sprite audit",
        result,
        sceneUrl: scene,
      }}
      onEnd={() => {
        document.body.dataset["battleAudit"] = "complete";
      }}
    />
  </div>,
);
