import { useEffect, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { BookOpen, ChevronRight, Pause, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGame, performTutorialAction } from "@/game/core/store";
import { TUTORIAL_MODES, type TutorialMode } from "@/game/core/tutorial";
import { useI18n } from "@/i18n";
import astra from "@/assets/tutorial/astra.png.asset.json";
import { STEP_PRESENTATION } from "./tutorialPresentation";
import "./tutorial.css";

export function TutorialGuide() {
  const g = useGame();
  const { t } = useI18n();
  const navigate = useNavigate();
  const path = useRouterState({ select: state => state.location.pathname });
  const tutorial = g.tutorial;
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [context, setContext] = useState<TutorialMode | null>(null);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [showText, setShowText] = useState(true);
  const [covered, setCovered] = useState(false);
  const [panelMode, setPanelMode] = useState<TutorialMode | null>(null);
  const presentation = tutorial ? STEP_PRESENTATION[tutorial.step] : null;
  const mode = panelMode ?? TUTORIAL_MODES.find(value => path === `/${value}`);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setReady(!document.querySelector('.language-shade, .ld-root') && g.languagePreference !== null);
      setCovered(Boolean(document.querySelector('.battle-viewport, .summon-result-stage, .bf-backdrop, .summon-result, .potion-use-dialog, .arn-modal')));
      setPanelMode(document.querySelector('.mission-title') ? "missions" : document.querySelector('.friend-dialog') ? "friendship" : null);
    }, 200);
    return () => window.clearInterval(timer);
  }, [g.languagePreference]);
  useEffect(() => {
    setShowText(true);
    if (tutorial?.finished && mode && !tutorial.contexts.includes(mode)) setContext(mode);
    else setContext(null);
  }, [path, tutorial?.finished, tutorial?.contexts, mode]);
  useEffect(() => {
    if (!tutorial || tutorial.paused || tutorial.finished || !presentation || presentation.path !== path || !ready) { setRect(null); return; }
    const measure = () => {
      if (document.querySelector('.battle-viewport, .battle-overlay, [aria-label="Batalha"]')) { setRect(null); return; }
      const element = document.querySelector(presentation.selector);
      if (!element) { setRect(null); return; }
      const bounds = element.getBoundingClientRect();
      if (bounds.width && bounds.height && bounds.top < window.innerHeight && bounds.bottom > 0) setRect({ left: bounds.left, top: Math.max(0, bounds.top), width: bounds.width, height: Math.min(bounds.height, window.innerHeight - Math.max(0, bounds.top)) });
    };
    measure();
    const timer = window.setInterval(measure, 500);
    window.addEventListener('resize', measure);
    return () => { window.clearInterval(timer); window.removeEventListener('resize', measure); };
  }, [path, tutorial?.step, tutorial?.paused, tutorial?.finished, presentation, ready]);

  const act = async (intent: "continue" | "pause" | "resume" | "context") => {
    setBusy(true); setError(false);
    try { await performTutorialAction(intent, context ?? undefined); if (intent === "context") setContext(null); }
    catch { setError(true); }
    finally { setBusy(false); }
  };
  if (!ready || covered) return null;
  const active = tutorial && !tutorial.paused && !tutorial.finished;
  const visible = active || context;
  const dialogueKey = context ? `context.${context}` : tutorial?.step ?? "welcome";
  const atObjective = presentation?.path === path;
  return <>
    {!visible && path === "/" && <Button variant="ghost" className="journey-launch" onClick={() => void navigate({ to: "/journey" })} aria-label={t("tutorial.title")} title={t("tutorial.title")}><img src={astra.url} alt="" /><BookOpen /></Button>}
    {visible && <>
      {rect && !context && <div className="tutorial-focus" aria-hidden style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }} />}
      <aside className={`tutorial-guide ${rect && rect.top > window.innerHeight * .5 ? "is-top" : "is-bottom"}`} aria-label={t("tutorial.guide")}>
        <img className="tutorial-astra" src={astra.url} alt={t("tutorial.guide")} />
        <div className="tutorial-dialogue">
          <div className="tutorial-caption"><span>{t("tutorial.guide")}</span><Button variant="ghost" size="icon" onClick={() => void act(context ? "context" : "pause")} title={t(context ? "tutorial.close" : "tutorial.pause")} aria-label={t(context ? "tutorial.close" : "tutorial.pause")}>{context ? <X /> : <Pause />}</Button></div>
          <h2>{t(`tutorial.${dialogueKey}.title`)}</h2>
          {showText && <p key={dialogueKey}>{t(`tutorial.${dialogueKey}.body`)}</p>}
          {showText && tutorial?.step === "summon" && !context && <p>{t("potion.starter_gift")}</p>}
          {showText && ((tutorial?.step === "battle" && !context) || context === "tower") && <p>{t("tutorial.battle.difficulty_note")}</p>}
          {error && <p role="alert">{t("tutorial.failed")}</p>}
          <div className="tutorial-controls">
            <Button variant="ghost" size="sm" onClick={() => setShowText(value => !value)}>{t("tutorial.skip")}</Button>
            {context ? <Button size="sm" disabled={busy} onClick={() => void act("context")}>{t("tutorial.continue")}<ChevronRight /></Button> : tutorial?.step === "welcome" || tutorial?.step === "explore" ? <Button size="sm" disabled={busy} onClick={() => void act("continue")}>{t("tutorial.continue")}<ChevronRight /></Button> : !atObjective ? <Button size="sm" onClick={() => presentation && void navigate({ to: presentation.path })}>{t("tutorial.go")}<ChevronRight /></Button> : <Button variant="outline" size="sm" onClick={() => { const element = presentation && document.querySelector(presentation.selector); element?.scrollIntoView({ block: "center", behavior: "smooth" }); }}>{t("tutorial.waiting")}</Button>}
          </div>
        </div>
      </aside>
    </>}
  </>;
}