import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Circle, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGame, performTutorialAction } from "@/game/core/store";
import { TUTORIAL_MODES, TUTORIAL_STEPS, type TutorialMode } from "@/game/core/tutorial";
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
  return <div className="reference-viewport"><main className="reference-stage journey-stage" aria-label={t("tutorial.title")}>
    <header className="journey-header"><Button variant="ghost" size="icon" asChild><Link to="/" aria-label={t("common.back_home")}><ArrowLeft /></Link></Button><h1>{t("tutorial.title")}</h1></header>
    <img className="journey-art" src={astra.url} alt={t("tutorial.guide")} />
    <p className="journey-progress">{t("tutorial.progress", { n: finishedChapters, total: 6 })}</p>
    <ol className="journey-chapters">{chapters.map((steps, index) => <li key={index}>{steps.every(step => completed.includes(step)) ? <Check aria-label={t("tutorial.completed")} /> : <Circle />}<div><h2>{t(`tutorial.chapter${index + 1}`)}</h2><p>{steps.map(step => t(`tutorial.${step}.title`)).join(" · ")}</p></div>{tutorial && steps.some(step => step === tutorial.step) && !tutorial.finished && <Button variant="ghost" size="icon" asChild><Link to={STEP_PRESENTATION[tutorial.step].path} aria-label={t("tutorial.go")}><Play /></Link></Button>}</li>)}</ol>
    {tutorial && !tutorial.finished && <div className="journey-actions"><Button disabled={busy} onClick={async () => { setBusy(true); try { await performTutorialAction(tutorial.paused ? "resume" : "pause"); } finally { setBusy(false); } }}>{t(tutorial.paused ? "tutorial.resume" : "tutorial.pause")}</Button></div>}
    <section className="journey-contexts">{TUTORIAL_MODES.map(mode => <Button key={mode} variant="outline" onClick={() => setSelected(mode)}>{t(`tutorial.context.${mode}.title`)}</Button>)}</section>
    {selected && <section className="journey-context-description"><h2>{t(`tutorial.context.${selected}.title`)}</h2><p>{t(`tutorial.context.${selected}.body`)}</p><Button variant="ghost" onClick={() => setSelected(null)}>{t("tutorial.close")}</Button></section>}
  </main></div>;
}