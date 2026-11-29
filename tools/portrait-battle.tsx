import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { BattleView } from "../src/components/game/BattleView";
import { heroById } from "../src/game/heroes";
import { REGULARS } from "../src/game/core/monsters";
import scene from "../src/assets/battle/scenes/scene-01.webp";
import "../src/styles.css";
const setup = {
  allies: ["db-goku", "db-vegeta", "bc-asta", "bc-noelle", "bc-yuno"].map((id) => heroById(id)!),
  enemies: [2, 60, 62, 25, 80].map((i) => REGULARS[i]!),
  enemyScale: 2.4,
  seed: 17,
  title: "5 × 5",
  sceneUrl: scene,
};
// These hosted Lovable UI files are served by its platform in production, not this isolated dev server.
window.addEventListener(
  "error",
  (event) => {
    const image = event.target;
    if (image instanceof HTMLImageElement && image.src.includes("/__l5e/assets-v1/")) {
      image.style.visibility = "hidden";
      document.body.dataset["hostedUiUnavailable"] = "true";
    }
  },
  true,
);
function Preview() {
  const [run, setRun] = useState(0);
  return (
    <div className="reference-viewport">
      <BattleView
        key={run}
        setup={setup}
        onEnd={() => {
          document.body.dataset["previewFinished"] = "true";
        }}
      />
      <nav
        aria-label="Comparar formatos"
        style={{
          position: "fixed",
          bottom: 6,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 9999,
          display: "flex",
          gap: 12,
          padding: 8,
          background: "rgba(12,14,25,.85)",
          color: "#f5d18a",
          borderRadius: 10,
          fontSize: 13,
        }}
      >
        <a href="?battleLayout=portrait">Vertical</a>
        <a href="?battleLayout=landscape">Horizontal</a>
        <button onClick={() => setRun(run + 1)}>Repetir</button>
      </nav>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
