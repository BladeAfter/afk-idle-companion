import { useState } from "react";
import auraFrame from "@/assets/ui/battle-aura-frame.webp.asset.json";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { loadFormation, saveFormation, placeHero, removeHero, type Formation } from "@/game/heroes/formation";
import { scaledHero, useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { HeroStars } from "./HeroStars";
import { ElementIcon } from "./ElementIcon";
import { GameArt } from "./GameArt";

const AURA: [number, number][] = [[50, 18.5], [75.9, 31.7], [74.7, 54.2], [50, 64.6], [25.4, 54.2], [24.3, 31.7]];

/** Seleção 5v5 antes da batalha, com duas vagas na frente e três no fundo. */
export function BattleFormationModal({ onClose, onFight }: { onClose: () => void; onFight: () => void }) {
  const g = useGame();
  const strongest = () => [...ALL_HEROES]
    .sort((a, b) => power(scaledHero(b)) - power(scaledHero(a)))
    .slice(0, 5)
    .map((h) => h.id);
  const [f, setF] = useState<Formation>(() => {
    const saved = loadFormation();
    if (saved.some(Boolean)) return saved;
    const best = strongest();
    saveFormation(best);
    return best;
  });
  const update = (n: Formation) => { setF(n); saveFormation(n); };
  const toggle = (id: string) => {
    const at = f.indexOf(id);
    if (at >= 0) return update(removeHero(f, at));
    const free = f.indexOf(null);
    if (free >= 0) update(placeHero(f, free, id));
  };
  const total = f.reduce((s, id) => { const h = id && heroById(id); return h ? s + power(scaledHero(h)) : s; }, 0);
  const roster = [...ALL_HEROES].sort((a, b) => power(scaledHero(b)) - power(scaledHero(a)));
  const count = f.filter(Boolean).length;

  const Slot = ({ i }: { i: number }) => {
    const h = f[i] ? heroById(f[i]!) : null;
    return <button type="button" onClick={() => h && update(removeHero(f, i))} className="bf-slot" aria-label={h ? `Remover ${h.name}` : `Espaço vazio ${i < 2 ? "da frente" : "do fundo"}`}>
      {h && <><img src={h.portraitAsset} alt={h.name} /><ElementIcon element={h.element} className="bf-el" /><b>{g.heroLevels?.[h.id] ?? 1}</b><HeroStars baseStars={h.stars} ascension={g.starAscend?.[h.id] ?? 0} className="bf-stars" /></>}
    </button>;
  };

  return (
    <div className="bf-backdrop" role="dialog" aria-modal="true" aria-label="Formação dos Heróis">
      <section className="bf-panel">
        <header className="bf-title">Formação Dos Heróis</header>
        <button type="button" onClick={onClose} className="bf-close" aria-label="Fechar">×</button>
        <div className="bf-content">
          <div className="bf-box">
            <div className="bf-toolbar">
              <div className="bf-power"><GameArt name="swords" /><strong>{compact(total)}</strong></div>
              <button type="button" className="bf-presets" onClick={() => update(strongest())}>Formações<br />Predefinidas</button>
            </div>
            <div className="bf-row">
              <div className="bf-line"><p>Fronte</p><div className="bf-slots"><Slot i={0} /><Slot i={1} /></div></div>
              <div className="bf-line is-back"><p>Fundo</p><div className="bf-slots"><Slot i={2} /><Slot i={3} /><Slot i={4} /></div></div>
              <button type="button" disabled={count === 0} onClick={onFight} className="bf-fight" aria-label="Lutar"><GameArt name="swords" /></button>
            </div>
          </div>
          <div className="bf-bonus">
            <div className="bf-aura" aria-hidden>
              <img src={auraFrame.url} alt="" draggable={false} />{AURA.map(([x, y], i) => { const id = f[i]; const el = id ? heroById(id)?.element : undefined; return <span key={i} style={{ left: `${x}%`, top: `${y}%` }}>{el && <ElementIcon element={el} />}</span>; })}
            </div>
            <div className="bf-bonus-copy">
              <p>Resumo da formação atual <span>(escolha até 5 heróis):</span></p>
              <div><span><strong>{count}/5</strong> Heróis</span><span><strong>{f.slice(0, 2).filter(Boolean).length}/2</strong> Frente</span><span><strong>{f.slice(2).filter(Boolean).length}/3</strong> Fundo</span></div>
              <small>Toque num herói para colocar ou tirar · a escolha fica salva</small>
            </div>
          </div>
        </div>
      </section>
      <div className="bf-roster" aria-label="Heróis disponíveis">
        {roster.map((h) => {
          const on = f.includes(h.id);
          return <button key={h.id} type="button" onClick={() => toggle(h.id)} className={`bf-card ${on ? "is-on" : ""}`} aria-pressed={on} aria-label={h.name}>
            <img src={h.portraitAsset} alt="" /><ElementIcon element={h.element} className="bf-el" /><b>{g.heroLevels?.[h.id] ?? 1}</b>
            <HeroStars baseStars={h.stars} ascension={g.starAscend?.[h.id] ?? 0} className="bf-stars" />{on && <i>✓</i>}
          </button>;
        })}
      </div>
    </div>
  );
}
