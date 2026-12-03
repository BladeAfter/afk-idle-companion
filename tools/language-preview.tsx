import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { LanguageGate, LanguageButton } from "../src/components/game/LanguageSelector";
import { initLocale, useI18n } from "../src/i18n";
import { useGame } from "../src/game/core/store";
import "../src/styles.css";
import "../src/styles/vertical-core.css";
export function Preview() {
  const { t } = useI18n();
  const g = useGame();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    initLocale();
    setReady(true);
  }, []);
  return (
    <>
      <LanguageGate ready={ready}>
        <div
          className="reference-viewport"
          style={{ background: "#16102b url('/summon/reveal-chamber.png') center/cover" }}
        >
          <section style={{ color: "#fff", padding: 30 }}>
            <h1>{t("profile.title")}</h1>
            <LanguageButton />
            <p>{g.languagePreference?.preferred_language}</p>
            {!ready && <button onClick={() => setReady(true)}>Loading complete</button>}
          </section>
        </div>
      </LanguageGate>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
