import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CombatSpriteEffects } from "../src/components/game/battle/CombatSpriteEffects";
const heroes = ["asta", "yuno", "noelle", "yami", "magna", "luck"];
function Preview() {
  const [cycle, setCycle] = useState(1);
  useEffect(() => {
    const id = setInterval(() => setCycle((n) => n + 1), 850);
    return () => clearInterval(id);
  }, []);
  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh" }}>
      {heroes.map((name, i) => (
        <span
          key={name}
          style={{
            position: "absolute",
            left: `${17 + (i % 3) * 33}%`,
            top: `${15 + Math.floor(i / 3) * 48}%`,
            color: "white",
          }}
        >
          {name}
        </span>
      ))}
      <CombatSpriteEffects
        effects={heroes.map((name, i) => ({
          id: cycle * 10 + i,
          kind: "burst",
          signature: `bc-${name}`,
          element: "Dark",
          x: 17 + (i % 3) * 33,
          y: 33 + Math.floor(i / 3) * 48,
          color: "white",
          big: true,
        }))}
      />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
