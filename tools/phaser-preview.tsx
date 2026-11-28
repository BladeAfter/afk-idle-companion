import React, { useCallback, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { PhaserSpecials, type PhaserCast } from "../src/components/game/battle/PhaserSpecials";
import { ALL_HEROES } from "../src/game/heroes";
const heroes = ALL_HEROES.filter((h) => h.specialId);
function Preview() {
  const [selected, setSelected] = useState("goku"),
    [variant, setVariant] = useState("default"),
    [cast, setCast] = useState<PhaserCast | null>(null),
    [ready, setReady] = useState(false),
    [paused, setPaused] = useState(false);
  const hero = heroes.find((h) => h.specialId === selected)!;
  const units = useMemo(
    () => [
      ...heroes.map((h) => ({ id: h.id + ":ally", asset: h.battleAsset!, width: 18, flip: false })),
      { id: "target", asset: "/combat/units/hero-0.png", width: 18, flip: true },
    ],
    [],
  );
  const onReady = useCallback(() => setReady(true), []);
  return (
    <>
      <div>
        <select
          aria-label="hero"
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            setVariant("default");
          }}
        >
          {heroes.map((h) => (
            <option key={h.id} value={h.specialId!}>
              {h.name}
            </option>
          ))}
        </select>
        <select aria-label="variant" value={variant} onChange={(e) => setVariant(e.target.value)}>
          <option value="default">Default</option>
          <option value="genki-dama">Genki Dama</option>
          <option value="cookie">Cookie</option>
        </select>
        <button
          disabled={!ready}
          onClick={() =>
            setCast({
              id: Date.now(),
              special: selected,
              variant,
              casterId: hero.id + ":ally",
              targetId: "target",
              x: 22,
              y: 80,
              tx: 78,
              ty: 80,
              duration: 900,
            })
          }
        >
          Cast
        </button>
        <button onClick={() => setCast(null)}>Cancel</button>
        <button onClick={() => setPaused(!paused)}>Pause</button>
      </div>
      <div
        data-phaser-battle
        style={{ position: "relative", width: "100%", aspectRatio: "16/9", overflow: "hidden" }}
      >
        <img
          data-combat-body={hero.id + ":ally"}
          src={hero.battleAsset!}
          style={{ position: "absolute", width: "18%", left: "13%", bottom: "20%" }}
        />
        <img
          data-combat-body="target"
          src="/combat/units/hero-0.png"
          style={{ position: "absolute", width: "18%", left: "69%", bottom: "20%" }}
        />
        <PhaserSpecials units={units} cast={cast} paused={paused} onReady={onReady} />
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
