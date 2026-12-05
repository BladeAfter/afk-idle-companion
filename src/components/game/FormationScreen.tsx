import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n";
import { Link } from "@tanstack/react-router";
import { heroById, power } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";
import { BACK_SLOTS, FRONT_SLOTS, emptyFormation, loadFormation, placeHero, removeHero, saveFormation, type Formation } from "@/game/heroes/formation";
import { compact } from "@/lib/format";
import { HeroCard } from "./HeroCard";
import { HeroStars } from "./HeroStars";
import { ElementIcon } from "./ElementIcon";
import { GameArt } from "./GameArt";
import { AdvisorPanel } from "./AdvisorPanel";
import { LandscapeStage } from "./LandscapeStage";
import { ownedHeroes } from "@/game/core/heroOwnership";
import { ClassMark } from "./ClassBadge";
import { officialClass, recommendedRow } from "@/game/core/classCatalog";
import { useClassTuning } from "@/game/core/classTuningClient";

const SLOT_POSITIONS: Record<number, { left: number; top: number }> = {
  0: { left: 20, top: 19.2 },
  1: { left: 32.7, top: 19.2 },
  2: { left: 15.4, top: 47.8 },
  3: { left: 26.3, top: 47.8 },
  4: { left: 37.2, top: 47.8 },
};

export function FormationScreen() {
  const g = useGame();
  const { t, n } = useI18n();
  const tuning = useClassTuning();
  const [f, setF] = useState<Formation>(emptyFormation);
  const [slot, setSlot] = useState(0);
  const [saved, setSaved] = useState(false);
  const [advisor, setAdvisor] = useState(false);
  useEffect(() => setF(loadFormation()), []);
  const total = f.reduce((s, id) => s + (id ? power(scaledHero(heroById(id)!)) : 0), 0);

  const Slot = ({ i }: { i: number }) => {
  const {t:uiT}=useInterfaceLanguage();
    const h = f[i] ? heroById(f[i]!) : undefined;
    const level = h ? (g.heroLevels[h.id] ?? 1) : 1;
    const asc = h ? (g.starAscend?.[h.id] ?? 0) : 0;
    const position = SLOT_POSITIONS[i]!;
    return (
      <button
        onClick={() => (h && slot === i ? setF(removeHero(f, i)) : setSlot(i))}
        aria-label={`${i < 2 ? t("formation.front") : t("formation.back")} ${h ? h.name : t("formation.empty")}`}
        className={`formation-reference-slot ${slot === i ? "is-selected" : ""} ${h ? "is-filled" : ""}`}
        style={{ left: `${position.left}%`, top: `${position.top}%` }}
      >
        {h ? (
          <>
            <ElementIcon element={h.element} className="formation-slot-el" />
            <ClassMark role={officialClass(h, tuning)} className="class-card-mark" />
            <b className="formation-slot-lv">{uiT("temple.lv")}{level}</b>
            <img src={h.portraitAsset} alt={h.name} className="formation-slot-img" />
            <HeroStars baseStars={h.stars} ascension={asc} className="formation-slot-stars" />
          </>
        ) : (
          <span className="formation-slot-empty">{t("formation.empty_c")}</span>
        )}
      </button>
    );
  };

  return (
    <LandscapeStage scene="forest" resources={false} label={t("formation.title")} portrait stageClassName="formation-portrait-stage">
      <header className="formation-portrait-header">
        <div className="formation-header-bar">
          <Link to="/" className="formation-reference-back" aria-label={t("common.back_home")}><GameArt name="back" /></Link>
          <h1 className="formation-reference-heading">{t("heroes.formation")}</h1>
          <Link to="/" className="formation-reference-home" aria-label={t("nav.home")}><GameArt name="home" /></Link>
        </div>
        <div className="formation-reference-resources">
          <span><GameArt name="gold" /><b>{compact(g.gold)}</b></span>
          <span><GameArt name="diamond" /><b>{compact(g.diamonds)}</b></span>
          <span><GameArt name="energy" /><b>{g.energy}</b></span>
        </div>
      </header>
      <section className="formation-portrait-board" aria-label={t("formation.board")}>
        <div className="formation-portrait-line is-front">
          <p className="formation-reference-row-label is-front">{t("formation.front")}</p>
          <div className="formation-portrait-slots">{FRONT_SLOTS.map((i) => <Slot key={i} i={i} />)}</div>
        </div>
        <div className="formation-portrait-line is-back">
          <p className="formation-reference-row-label is-back">{t("formation.back")}</p>
          <div className="formation-portrait-slots">{BACK_SLOTS.map((i) => <Slot key={i} i={i} />)}</div>
        </div>
      </section>
      {f.some((id, i) => {
        const hero = id && heroById(id);
        return hero && recommendedRow(hero, tuning) !== (i < 2 ? "front" : "back");
      }) && <p className="class-formation-tip">{t("class.formation_hint")}</p>}
      <div className="formation-portrait-actions">
        <button onClick={() => setAdvisor(true)} className="integrated-art-button formation-reference-action is-advisor">{t("formation.ai")}</button>
        <button onClick={() => { saveFormation(f); setSaved(true); setTimeout(() => setSaved(false), 1200); }} className="integrated-art-button formation-reference-action is-save">{saved ? t("formation.saved") : t("formation.save")}</button>
      </div>
      <h2 className="formation-reference-collection-heading">{t("formation.collection_power", { n: n(total) })}</h2>
      <section className="formation-reference-grid" aria-label={t("formation.collection")}>
        {ownedHeroes(g).map((h) => <HeroCard key={h.id} hero={h} dim={f.includes(h.id)} onClick={() => { const n = placeHero(f, slot, h.id); setF(n); const e = n.findIndex((x) => !x); if (e >= 0) setSlot(e); }} />)}
      </section>
      {advisor && <AdvisorPanel onClose={() => setAdvisor(false)} onApply={(n) => { setF(n); saveFormation(n); }} />}
    </LandscapeStage>
  );
}
