import { useState } from "react";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { loadFormation, saveFormation, placeHero, removeHero, type Formation } from "@/game/heroes/formation";
import { scaledHero, useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { HeroStars } from "./HeroStars";
import { ElementIcon } from "./ElementIcon";

/** Seleção de heróis antes da batalha: 2 na frente, 3 atrás, lista de heróis embaixo. */
export function BattleFormationModal({ onClose, onFight }: { onClose: () => void; onFight: () => void }) {
  const g = useGame();
  const [f, setF] = useState<Formation>(() => {
    const saved = loadFormation();
    if (saved.some(Boolean)) return saved;
    const best = [...ALL_HEROES].sort((a, b) => power(scaledHero(b)) - power(scaledHero(a))).slice(0, 5).map((h) => h.id);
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
    return <button type="button" onClick={() => h && update(removeHero(f, i))} className="bf-slot" aria-label={h ? `Remover ${h.name}` : "Espaço vazio"}>
      {h && <><img src={h.portraitAsset} alt={h.name} /><ElementIcon element={h.element} className="bf-el" /><b>{g.heroLevels?.[h.id] ?? 1}</b><HeroStars baseStars={h.stars} ascension={g.starAscend?.[h.id] ?? 0} className="bf-stars" /></>}
    </button>;
  };
  return (
    <div className="bf-backdrop" role="dialog" aria-label="Formação dos Heróis">
      <section className="bf-panel">
        <header className="bf-title">Formação dos Heróis<button type="button" onClick={onClose} className="bf-close" aria-label="Fechar">✕</button></header>
        <div className="bf-box">
          <div className="bf-power">Poder <strong>{compact(total)}</strong></div>
          <div className="bf-row">
            <div><p>Frente</p><div className="bf-slots"><Slot i={0} /><Slot i={1} /></div></div>
            <div><p>Fundo</p><div className="bf-slots"><Slot i={2} /><Slot i={3} /><Slot i={4} /></div></div>
            <button type="button" disabled={count === 0} onClick={onFight} className="bf-fight">Lutar</button>
          </div>
        </div>
        <p className="bf-hint">{count}/5 heróis na equipe · toque num herói para colocar ou tirar</p>
      </section>
      <div className="bf-roster">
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
