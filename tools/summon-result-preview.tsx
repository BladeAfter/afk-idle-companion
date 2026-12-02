import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { SummonResult } from "../src/components/game/SummonResult";
import { ALL_HEROES, heroById } from "../src/game/heroes";
import { setLocale, type Locale } from "../src/i18n";
import "../src/styles.css";
import "../src/styles/vertical-core.css";
import "../src/styles/vertical-campaign-heroes.css";
const query = new URLSearchParams(location.search);
const hero = heroById(query.get("hero") ?? "db-pan")!;
const count = Math.min(100, Math.max(1, Number(query.get("count")) || 1));
const heroes =
  count === 1
    ? [hero]
    : Array.from({ length: count }, (_, i) => ALL_HEROES[i % ALL_HEROES.length]!);
if (query.has("locale")) void setLocale(query.get("locale") as Locale, false);
function Preview() {
  const [visible, show] = useState(true);
  return visible ? (
    <SummonResult
      heroes={heroes}
      ascensions={{}}
      starAscensions={{}}
      onConfirm={() => {
        document.body.dataset["confirmed"] = "true";
        show(false);
      }}
    />
  ) : null;
}
createRoot(document.getElementById("root")!).render(<Preview />);
