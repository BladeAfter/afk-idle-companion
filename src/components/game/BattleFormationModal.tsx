import { useEffect, useState } from "react";
import { useI18n } from "@/i18n";
import auraFrame from "@/assets/ui/battle-aura-frame.webp.asset.json";
import { heroById, power, type HeroDef } from "@/game/heroes";
import { loadFormation, saveFormation, placeHero, removeHero, type Formation } from "@/game/heroes/formation";
import { scaledHero, useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { HeroStars } from "./HeroStars";
import { ElementIcon } from "./ElementIcon";
import { GameArt } from "./GameArt";
import { ownedHeroes } from "@/game/core/heroOwnership";
import { ClassBadge, ClassMark } from "./ClassBadge";
import { officialClass } from "@/game/core/classCatalog";
import { useClassTuning } from "@/game/core/classTuningClient";

const AURA: [number, number][] = [[50, 18.5], [75.9, 31.7], [74.7, 54.2], [50, 64.6], [25.4, 54.2], [24.3, 31.7]];

/** Seleção 5v5 antes da batalha, com duas vagas na frente e três no fundo. */
export function BattleFormationModal({ onClose, onFight, enemies }: { onClose: () => void; onFight: () => void; enemies?: HeroDef[] }) {
  const g = useGame();
  const tuning = useClassTuning();
  const strongest = () => [...ownedHeroes(g)]
    .sort((a, b) => power(scaledHero(b)) - power(scaledHero(a)))
    .slice(0, 5)
    .map((h) => h.id);
  const [f, setF] = useState<Formation>(() => {
    const saved = loadFormation();
    if (saved.some(Boolean)) return saved;
    return strongest();
  });
  useEffect(() => { saveFormation(f); }, []);
  const { t } = useI18n();
  const update = (n: Formation) => { setF(n); saveFormation(n); };
  const toggle = (id: string) => {
    const at = f.indexOf(id);
    if (at >= 0) return update(removeHero(f, at));
    const free = f.indexOf(null);
    if (free >= 0) update(placeHero(f, free, id));
  };
  const total = f.reduce((s, id) => { const h = id && heroById(id); return h ? s + power(scaledHero(h)) : s; }, 0);
  const roster = [...ownedHeroes(g)].sort((a, b) => power(scaledHero(b)) - power(scaledHero(a)));
  const count = f.filter(Boolean).length;

  const Slot = ({ i }: { i: number }) => {
    const h = f[i] ? heroById(f[i]!) : null;
    return <button type="button" onClick={() => h && update(removeHero(f, i))} className="bf-slot" aria-label={h ? t("formation.remove", { name: h.name }) : i < 2 ? t("formation.empty_front") : t("formation.empty_back")}>
      {h && <><img src={h.portraitAsset} alt={h.name} /><ElementIcon element={h.element} className="bf-el" /><ClassMark role={officialClass(h, tuning)} className="class-card-mark" /><b>{g.heroLevels?.[h.id] ?? 1}</b><HeroStars baseStars={h.stars} ascension={g.starAscend?.[h.id] ?? 0} className="bf-stars" /></>}
    </button>;
  };

  return (
    <div className="bf-backdrop" role="dialog" aria-modal="true" aria-label={t("formation.title")}>
      <section className="bf-panel">
        <header className="bf-title">{t("formation.title")}</header>
        <button type="button" onClick={onClose} className="bf-close" aria-label={t("common.close")}>×</button>
        <div className="bf-content">
          <div className="bf-box">
            <div className="bf-toolbar">
              <div className="bf-power"><GameArt name="swords" /><strong>{compact(total)}</strong></div>
              <button type="button" className="bf-presets" onClick={() => update(strongest())}>{t("formation.presets")}</button>
            </div>
            <div className="bf-row">
              <div className="bf-line"><p>{t("formation.front")}</p><div className="bf-slots"><Slot i={0} /><Slot i={1} /></div></div>
              <div className="bf-line is-back"><p>{t("formation.back")}</p><div className="bf-slots"><Slot i={2} /><Slot i={3} /><Slot i={4} /></div></div>
              <button type="button" disabled={count === 0} onClick={onFight} className="bf-fight" aria-label={t("formation.fight")}><GameArt name="swords" /></button>
            </div>
          </div>
          <div className="bf-bonus">
            <div className="bf-aura" aria-hidden>
              <img src={auraFrame.url} alt="" draggable={false} />{AURA.map(([x, y], i) => { const id = f[i]; const el = id ? heroById(id)?.element : undefined; return <span key={i} style={{ left: `${x}%`, top: `${y}%` }}>{el && <ElementIcon element={el} />}</span>; })}
            </div>
            <div className="bf-bonus-copy">
              <p>{t("formation.summary")} <span>{t("formation.summary_hint")}</span></p>
              <div><span><strong>{count}/5</strong> {t("nav.heroes")}</span><span><strong>{f.slice(0, 2).filter(Boolean).length}/2</strong> {t("formation.front")}</span><span><strong>{f.slice(2).filter(Boolean).length}/3</strong> {t("formation.back")}</span></div>
              <small>{t("formation.tap_hint")}</small>
              <small className="class-formation-tip">{t("class.formation_hint")}</small>
            </div>
          </div>
          {!!enemies?.length && <div className="class-enemies" aria-label={t("campaign.enemy")}>
            {enemies.map((enemy, slot) => <ClassBadge key={enemy.id + slot} hero={enemy} />)}
          </div>}
        </div>
      </section>
      <div className="bf-roster" aria-label={t("formation.available")}>
        {roster.map((h) => {
          const on = f.includes(h.id);
          return <button key={h.id} type="button" onClick={() => toggle(h.id)} className={`bf-card ${on ? "is-on" : ""}`} aria-pressed={on} aria-label={h.name}>
            <img src={h.portraitAsset} alt="" /><ElementIcon element={h.element} className="bf-el" /><ClassMark role={officialClass(h, tuning)} className="class-card-mark" /><b>{g.heroLevels?.[h.id] ?? 1}</b>
            <HeroStars baseStars={h.stars} ascension={g.starAscend?.[h.id] ?? 0} className="bf-stars" />{on && <i>✓</i>}
          </button>;
        })}
      </div>
    </div>
  );
}
