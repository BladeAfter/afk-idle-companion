import React from "react";
import { createRoot } from "react-dom/client";
import { ImportedActor } from "../src/components/game/battle/ImportedActor";
import { ALL_HEROES } from "../src/game/heroes";
function Preview() {
  const [attack, setAttack] = React.useState(false);
  return (
    <>
      <button onClick={() => setAttack(!attack)}>Attack / idle</button>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)" }}>
        {[0, 1, 2, 3, 4, 106, 107, 110, 120, 125].map((id) => {
          const hero = ALL_HEROES.find((h) => h.sourceId === id)!;
          return (
            <div key={id} style={{ position: "relative", minWidth: 0 }}>
              <ImportedActor hero={hero} state={attack ? "skill" : "idle"} autoTransform />
              <p style={{ textAlign: "center" }}>{hero.name}</p>
            </div>
          );
        })}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
