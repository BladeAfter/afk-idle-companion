import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Circle, Play } from "lucide-react";
import { useGame, performTutorialAction } from "@/game/core/store";
import { TUTORIAL_MODES, type TutorialMode } from "@/game/core/tutorial";
import { useI18n } from "@/i18n";
import astra from "@/assets/tutorial/astra.png.asset.json";
import { STEP_PRESENTATION } from "./tutorialPresentation";
import "./tutorial.css";

export function JourneyScreen() {
  const { t } = useI18n();
  const tutorial = useGame().tutorial;
  const [selected, setSelected] = useState<TutorialMode | null>(null);
  const [busy, setBusy] = useState(false);
  const completed = tutorial?.completed ?? [];
  const chapters = [["welcome"], ["summon", "formation"], ["battle"], ["upgrade"], ["afk"], ["explore"]] as const;
  const finishedChapters = chapters.filter(steps => steps.every(step => completed.includes(step))).length;
  const pct = Math.round((finishedChapters / chapters.length) * 100);
  return (
    <div className="reference-viewport">
      <main className="reference-stage journey-stage" aria-label={t("tutorial.title")}>
        <header className="journey-header">
          <Link to="/" className="journey-back" aria-label={t("common.back_home")}><ArrowLeft size={16} /></Link>
          <h1>{t("tutorial.title")}</h1>
          <span className="journey-badge">{finishedChapters}/6</span>
        </header>

        <section className="journey-hero-card">
          <img className="journey-art" src={astra.url} alt={t("tutorial.guide")} />
          <div className="journey-hero-meta">
            <p className="journey-progress">{t("tutorial.progress", { n: finishedChapters, total: 6 })}</p>
            <div className="journey-bar"><i style={{ width: `${pct}%` }} /></div>
            {tutorial && !tutorial.finished && (
              <Button variant="ghost"
                type="button"
                className="journey-pause-btn"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try { await performTutorialAction(tutorial.paused ? "resume" : "pause"); } finally { setBusy(false); }
                }}
              >
                {t(tutorial.paused ? "tutorial.resume" : "tutorial.pause")}
              </Button>
            )}
          </div>
        </section>

        <ol className="journey-chapters">
          {chapters.map((steps, index) => {
            const done = steps.every((step) => completed.includes(step));
            const active = Boolean(tutorial && steps.some((step) => step === tutorial.step) && !tutorial.finished);
            return (
              <li key={index} className={`${done ? "is-done" : ""} ${active ? "is-active" : ""}`}>
                <span className="journey-step-icon">
                  {done ? <Check size={14} aria-label={t("tutorial.completed")} /> : <Circle size={13} />}
                </span>
                <div>
                  <h2>{t(`tutorial.chapter${index + 1}`)}</h2>
                  <p>{steps.map((step) => t(`tutorial.${step}.title`)).join(" · ")}</p>
                </div>
                {active && tutorial && (
                  <Link to={STEP_PRESENTATION[tutorial.step].path} className="journey-play-btn" aria-label={t("tutorial.go")}>
                    <Play size={13} />
                  </Link>
                )}
              </li>
            );
          })}
        </ol>

        <section className="journey-contexts">
          {TUTORIAL_MODES.map((mode) => (
            <Button variant="ghost"
              key={mode}
              type="button"
              className={`journey-mode-btn ${selected === mode ? "is-selected" : ""}`}
              onClick={() => setSelected((cur) => (cur === mode ? null : mode))}
              aria-pressed={selected === mode}
            >
              {t(`tutorial.context.${mode}.title`)}
            </Button>
          ))}
        </section>

        {selected && (
          <section className="journey-context-description">
            <header>
              <h2>{t(`tutorial.context.${selected}.title`)}</h2>
              <Button variant="ghost" type="button" onClick={() => setSelected(null)} aria-label={t("tutorial.close")}>×</Button>
            </header>
            <p>{t(`tutorial.context.${selected}.body`)}</p>
            {selected === "tower" && <p>{t("tutorial.battle.difficulty_note")}</p>}
          </section>
        )}
      </main>
    </div>
  );
}