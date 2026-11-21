import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { actions, useGame } from "@/game/core/store";
import { SUMMON_COST } from "@/game/core/economy";
import { compact } from "@/lib/format";
import type { HeroDef } from "@/game/heroes";
import { HeroCard } from "./HeroCard";
import { LandscapeStage } from "./LandscapeStage";

type SummonType = "basic" | "heroic" | "friendship";

const TYPES: { id: SummonType; name: string; note: string; top: string }[] = [
  { id: "basic", name: "Invocação Básica", note: "Em breve", top: "12.5%" },
  { id: "heroic", name: "Invocação Heroica", note: `${SUMMON_COST} diamantes por herói`, top: "35%" },
  { id: "friendship", name: "Invocação de Amizade", note: "Em breve", top: "57%" },
];

export function SummonScreen() {
  const g = useGame();
  const [activeType, setActiveType] = useState<SummonType>("heroic");
  const [results, setResults] = useState<HeroDef[] | null>(null);
  const [message, setMessage] = useState("");
  const [skip, setSkip] = useState(false);

  const perform = (count: 1 | 10 | 100) => {
    if (activeType !== "heroic") {
      setMessage("Este círculo ainda está selado. Use a Invocação Heroica.");
      return;
    }
    const total = SUMMON_COST * count;
    if (g.diamonds < total) {
      setMessage(`Diamantes insuficientes: faltam ${compact(total - g.diamonds)}.`);
      return;
    }
    const heroes: HeroDef[] = [];
    for (let i = 0; i < count; i += 1) {
      const hero = actions.summon();
      if (hero) heroes.push(hero);
    }
    if (!heroes.length) {
      setMessage("Não foi possível concluir a invocação.");
      return;
    }
    setMessage("");
    setResults(heroes);
  };

  const selectType = (type: SummonType) => {
    setActiveType(type);
    setMessage(type === "heroic" ? "" : "Este círculo será liberado em uma próxima atualização.");
  };

  return (
    <LandscapeStage scene="summon" resources={false} label="Círculo de Convocação">
      <Link to="/" aria-label="Voltar ao reino" className="reference-hotspot left-[4.3%] top-[0.8%] h-[10%] w-[6%]" />
      <div className="summon-reference-diamonds" aria-label={`${g.diamonds} diamantes`}>{compact(g.diamonds)}</div>
      <div className="summon-reference-progress">{g.stats.summons % 1000}/1000</div>

      <Link to="/heroes" aria-label="Ver coleção de heróis" className="reference-hotspot left-[81.8%] top-[0.8%] h-[10%] w-[5%]" />
      <button onClick={() => setMessage(`Cada invocação custa ${SUMMON_COST} diamantes e concede um herói e 10 fragmentos.`)} aria-label="Informações da invocação" className="reference-hotspot left-[86.9%] top-[0.8%] h-[10%] w-[5%]" />
      <button onClick={() => setMessage("Invoque no círculo heroico, monte sua formação e evolua os heróis com os fragmentos recebidos.")} aria-label="Ajuda da invocação" className="reference-hotspot left-[92%] top-[0.8%] h-[10%] w-[5%]" />

      {TYPES.map((type) => (
        <button
          key={type.id}
          type="button"
          onClick={() => selectType(type.id)}
          aria-pressed={activeType === type.id}
          className="summon-reference-type"
          style={{ top: type.top }}
        >
          <strong>{type.name}</strong>
          <span>{type.note}</span>
        </button>
      ))}

      <button type="button" onClick={() => setSkip((value) => !value)} aria-pressed={skip} className="summon-reference-skip">
        Pular animação: {skip ? "sim" : "não"}
      </button>

      <button type="button" onClick={() => perform(1)} className="summon-reference-action left-[36.8%]">
        <strong>Invocar</strong><span>{compact(SUMMON_COST)} diamantes</span>
      </button>
      <button type="button" onClick={() => perform(10)} className="summon-reference-action left-[55%]">
        <strong>Invocar 10</strong><span>{compact(SUMMON_COST * 10)} diamantes</span>
      </button>
      <button type="button" onClick={() => perform(100)} className="summon-reference-action left-[73.4%]">
        <strong>Invocar 100</strong><span>{compact(SUMMON_COST * 100)} diamantes</span>
      </button>

      {message && <p role="status" className="summon-reference-message">{message}</p>}

      {results && (
        <div className={`summon-reference-results ${skip ? "is-skipped" : ""}`} role="dialog" aria-label="Resultado da invocação">
          <button type="button" onClick={() => setResults(null)} className="summon-reference-back">Voltar</button>
          {results.length === 1 && results[0] ? (
            <div className="summon-reference-single">
              <img src={results[0].portraitAsset} alt={results[0].name} />
              <span className="sr-only">{results[0].name} · Nível 1 · +10 fragmentos</span>
            </div>
          ) : (
            <div className="summon-reference-grid">
              {results.map((hero, index) => <HeroCard key={`${hero.id}-${index}`} hero={hero} />)}
            </div>
          )}
          <button type="button" onClick={() => setResults(null)} className="reference-button summon-reference-again">Invocar novamente</button>
        </div>
      )}
    </LandscapeStage>
  );
}
