import { useEffect, useState } from "react";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { scaledHero } from "@/game/core/store";
import { BACK_SLOTS, FRONT_SLOTS, emptyFormation, loadFormation, placeHero, removeHero, saveFormation, type Formation } from "@/game/heroes/formation";
import { BattleSprite } from "./BattleSprite";
import { HeroCard } from "./HeroCard";
import { ScreenShell } from "./ScreenShell";
import { AdvisorPanel } from "./AdvisorPanel";
import { GameArt } from "./GameArt";

export function FormationScreen() {
  const [f, setF] = useState<Formation>(emptyFormation);
  const [slot, setSlot] = useState(0);
  const [saved, setSaved] = useState(false);
  const [advisor, setAdvisor] = useState(false);
  useEffect(() => setF(loadFormation()), []);
  const total = f.reduce((s, id) => s + (id ? power(scaledHero(heroById(id)!)) : 0), 0);

  const Slot = ({ i }: { i: number }) => {
    const h = f[i] ? heroById(f[i]!) : undefined;
    return <button onClick={() => (h && slot === i ? setF(removeHero(f, i)) : setSlot(i))} className={`flex h-28 w-20 items-center justify-center rounded-xl border-2 border-dashed ${slot === i ? "border-gold glow-gold" : "border-gold-deep/60"} bg-panel`}>{h ? <BattleSprite hero={h} /> : <span className="font-display text-[10px] font-bold uppercase text-gold-deep">Vazio</span>}</button>;
  };

  return (
    <ScreenShell title="Formation 5v5" right={<span className="flex items-center gap-1 font-display text-xs font-bold text-gold-soft"><GameArt name="swords" className="h-7 w-7" />{total.toLocaleString()}</span>}>
      <div className="game-frame mb-3 flex items-center justify-center gap-6 rounded-2xl p-4"><div className="flex flex-col gap-2"><p className="text-center text-[10px] uppercase text-ink-dim">Back</p>{BACK_SLOTS.map((i) => <Slot key={i} i={i} />)}</div><div className="flex flex-col gap-2"><p className="text-center text-[10px] uppercase text-ink-dim">Front</p>{FRONT_SLOTS.map((i) => <Slot key={i} i={i} />)}</div></div>
      <div className="mb-3 flex gap-2">
        <p className="flex-1 text-xs text-ink-dim">Escolha um espaço e toque num herói. Toque de novo num espaço selecionado para remover.</p>
        <button onClick={() => setAdvisor(true)} className="game-frame flex items-center gap-1 rounded-lg px-2 font-display text-xs font-bold text-gold-soft"><GameArt name="oracle" className="h-8 w-8" />IA</button>
        <button onClick={() => { saveFormation(f); setSaved(true); setTimeout(() => setSaved(false), 1200); }} className="bg-gold-gradient rounded-lg px-4 font-display text-xs font-bold uppercase text-panel-strong">{saved ? "Salvo!" : "Salvar"}</button>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">{ALL_HEROES.map((h) => <HeroCard key={h.id} hero={h} dim={f.includes(h.id)} onClick={() => { const n = placeHero(f, slot, h.id); setF(n); const e = n.findIndex((x) => !x); if (e >= 0) setSlot(e); }} />)}</div>
      {advisor && <AdvisorPanel onClose={() => setAdvisor(false)} onApply={(n) => { setF(n); saveFormation(n); }} />}
    </ScreenShell>
  );
}
