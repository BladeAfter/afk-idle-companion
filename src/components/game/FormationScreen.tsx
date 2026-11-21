import { useEffect, useState } from "react";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { scaledHero } from "@/game/core/store";
import { BACK_SLOTS, FRONT_SLOTS, emptyFormation, loadFormation, placeHero, removeHero, saveFormation, type Formation } from "@/game/heroes/formation";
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
    return <button onClick={() => (h && slot === i ? setF(removeHero(f, i)) : setSlot(i))} className={`flex aspect-square w-[6.5cqw] items-center justify-center overflow-hidden rounded-[0.8cqw] border-2 ${slot === i ? "border-gold glow-gold" : "border-gold-deep"} bg-wood-dark/25`}>{h ? <img src={h.portraitAsset} alt={h.name} className="h-full w-full object-contain" /> : <span className="font-display text-[0.8cqw] font-bold uppercase">Vazio</span>}</button>;
  };

  return (
    <ScreenShell title="Formação dos Heróis" right={<span className="flex items-center gap-1 font-display text-[1.1cqw] font-bold"><GameArt name="swords" className="h-[2cqw] w-[2cqw]" />{total.toLocaleString()}</span>}>
      <div className="grid h-full grid-cols-[38%_1fr] gap-[2%]">
        <section className="reference-panel-inner rounded-[1.5cqw] p-[3%] text-parchment">
          <div className="flex h-full flex-col items-center justify-center gap-[2cqw]">
            <div><p className="mb-[0.7cqw] text-center font-display text-[1.1cqw] font-black">Frente</p><div className="flex justify-center gap-[1cqw]">{FRONT_SLOTS.map((i) => <Slot key={i} i={i} />)}</div></div>
            <div><p className="mb-[0.7cqw] text-center font-display text-[1.1cqw] font-black">Fundo</p><div className="flex justify-center gap-[1cqw]">{BACK_SLOTS.map((i) => <Slot key={i} i={i} />)}</div></div>
            <p className="max-w-[30cqw] text-center text-[0.9cqw]">Dois heróis na frente absorvem os ataques. Três atrás ganham espaço para atacar.</p>
            <div className="flex gap-[0.8cqw]"><button onClick={() => setAdvisor(true)} className="reference-button rounded-[0.7cqw] px-[1.2cqw] py-[0.6cqw] font-display text-[0.9cqw] font-black">Conselheiro IA</button><button onClick={() => { saveFormation(f); setSaved(true); setTimeout(() => setSaved(false), 1200); }} className="reference-button-green rounded-[0.7cqw] px-[1.5cqw] py-[0.6cqw] font-display text-[0.9cqw] font-black">{saved ? "Salvo!" : "Salvar"}</button></div>
          </div>
        </section>
        <section className="reference-panel-inner min-h-0 overflow-y-auto rounded-[1.5cqw] p-[2%]">
          <div className="grid grid-cols-5 gap-[2%]">{ALL_HEROES.map((h) => <HeroCard key={h.id} hero={h} dim={f.includes(h.id)} onClick={() => { const n = placeHero(f, slot, h.id); setF(n); const e = n.findIndex((x) => !x); if (e >= 0) setSlot(e); }} />)}</div>
        </section>
      </div>
      {advisor && <AdvisorPanel onClose={() => setAdvisor(false)} onApply={(n) => { setF(n); saveFormation(n); }} />}
    </ScreenShell>
  );
}
