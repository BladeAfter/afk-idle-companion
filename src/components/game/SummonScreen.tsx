import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { actions, useGame } from "@/game/core/store";
import { SUMMON_COST } from "@/game/core/economy";
import { HeroStars } from "./HeroStars";
import { compact } from "@/lib/format";
import { ALL_HEROES, type HeroDef } from "@/game/heroes";
import ringOuter from "@/assets/landscape/summon-ring-outer.png.asset.json";
import ringInner from "@/assets/landscape/summon-ring-inner.png.asset.json";
import singleAltar from "@/assets/landscape/summon-single-altar.webp.asset.json";
import { HeroCard } from "./HeroCard";
import { LandscapeStage } from "./LandscapeStage";

type SummonType = "basic" | "heroic" | "friendship";

const TYPES: { id: SummonType; name: string; shortName: string; note: string; top: string }[] = [
  { id: "basic", name: "Convocação básica", shortName: "Básica", note: "", top: "17.5%" },
  { id: "heroic", name: "Convocação heroica", shortName: "Heroica", note: `${SUMMON_COST} diamantes por herói`, top: "38%" },
  { id: "friendship", name: "Convocação Amiga", shortName: "Amiga", note: "", top: "60%" },
];

export function SummonScreen() {
  const g = useGame();
  const featured = ALL_HEROES.find((hero) => hero.id === "bc-yuno") ?? ALL_HEROES[0];
  const [activeType, setActiveType] = useState<SummonType>("heroic");
  const [results, setResults] = useState<HeroDef[] | null>(null);
  const [message, setMessage] = useState("");
  const [skip, setSkip] = useState(false);
  const [casting, setCasting] = useState(false);
  const timer = useRef<number | null>(null);
  const pending = useRef<HeroDef[] | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const perform = (count: 1 | 10 | 100) => {
    if (casting) return;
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
    if (skip) {
      setResults(heroes);
      return;
    }
    pending.current = heroes;
    setCasting(true);
    timer.current = window.setTimeout(() => {
      setResults(heroes);
      pending.current = null;
      setCasting(false);
      timer.current = null;
    }, 1400);
  };

  const selectType = (type: SummonType) => {
    setActiveType(type);
    setMessage(type === "heroic" ? "" : "Este círculo será liberado em uma próxima atualização.");
  };

  const toggleSkip = () => {
    const next = !skip;
    setSkip(next);
    if (next && pending.current) {
      if (timer.current !== null) window.clearTimeout(timer.current);
      setResults(pending.current);
      pending.current = null;
      setCasting(false);
      timer.current = null;
    }
  };

  return (
    <LandscapeStage scene="summon" resources={false} label="Círculo de Convocação" portrait stageClassName="summon-portrait-stage">
      <div className="summon-portrait-topbar">
        <Link to="/" aria-label="Voltar ao reino" className="reference-hotspot left-[4.3%] top-[0.8%] h-[10%] w-[6%]"><span className="summon-portrait-control-label">‹</span></Link>
        <div className="summon-reference-diamonds" aria-label={`${g.diamonds} diamantes`}>{compact(g.diamonds)}</div>
        <div className="summon-reference-progress-fill" style={{ width: `${((g.stats.summons % 1000) / 1000) * 21.6}%` }} aria-hidden />
        <div className="summon-reference-progress">{g.stats.summons % 1000}/1000</div>
        <Link to="/heroes" aria-label="Ver coleção de heróis" className="reference-hotspot left-[81.8%] top-[0.8%] h-[10%] w-[5%]"><span className="summon-portrait-control-label">Heróis</span></Link>
        <button onClick={() => setMessage(`Cada invocação custa ${SUMMON_COST} diamantes e concede um herói e 10 fragmentos.`)} aria-label="Informações da invocação" className="reference-hotspot left-[86.9%] top-[0.8%] h-[10%] w-[5%]"><span className="summon-portrait-control-label">Info</span></button>
        <button onClick={() => setMessage("Invoque no círculo heroico, monte sua formação e evolua os heróis com os fragmentos recebidos.")} aria-label="Ajuda da invocação" className="reference-hotspot left-[92%] top-[0.8%] h-[10%] w-[5%]"><span className="summon-portrait-control-label">Ajuda</span></button>
      </div>

      <div className="summon-reference-types">
        {TYPES.map((type) => (
          <button
            key={type.id}
            type="button"
            onClick={() => selectType(type.id)}
            aria-pressed={activeType === type.id}
            className="summon-reference-type"
            style={{ top: type.top }}
          >
            <strong><span className="summon-type-full-name">{type.name}</span><span className="summon-type-short-name">{type.shortName}</span></strong>
            <span className="summon-reference-counter">0</span>
            {type.note && <small>{type.note}</small>}
          </button>
        ))}
      </div>

      <section className="summon-portrait-circle-zone" aria-label="Círculo mágico e herói em destaque">
        <div className={`summon-reference-circle ${casting ? "is-casting" : ""}`} aria-hidden>
          <div className="summon-reference-core" />
          <img src={ringOuter.url} alt="" className="summon-reference-ring-outer" />
          <img src={ringInner.url} alt="" className="summon-reference-ring-inner" />
        </div>
        {featured && <Link to="/heroes" aria-label={`Herói em destaque: ${featured.name}`} className="summon-reference-feature">
          <span className="summon-reference-feature-up">UP</span>
          <span className="summon-reference-feature-plus" aria-hidden>+</span>
          <img src={featured.portraitAsset} alt={featured.name} />
          <HeroStars baseStars={featured.stars} ascension={g.starAscend?.[featured.id] ?? 0} className="summon-reference-feature-stars" />
          <strong>{g.stats.summons % 500}/500</strong>
        </Link>}
      </section>

      <button type="button" onClick={toggleSkip} aria-pressed={skip} className="summon-reference-skip">
        <span aria-hidden>{skip ? "✓" : ""}</span><strong>Pular cena</strong>
      </button>

      <div className="summon-portrait-actions">
        <button type="button" disabled={casting} onClick={() => perform(1)} className="summon-reference-action left-[36.8%]">
          <strong>Convocar</strong><span>{compact(SUMMON_COST)} diamantes</span>
        </button>
        <button type="button" disabled={casting} onClick={() => perform(10)} className="summon-reference-action left-[55%]">
          <strong>Convocar 10</strong><span>{compact(SUMMON_COST * 10)} diamantes</span>
        </button>
        <button type="button" disabled={casting} onClick={() => perform(100)} className="summon-reference-action left-[73.4%]">
          <strong>Convocar 100</strong><span>{compact(SUMMON_COST * 100)} diamantes</span>
        </button>
      </div>

      {message && <p role="status" className="summon-reference-message">{message}</p>}

      {results && results.length === 1 && results[0] && (() => {
        const hero = results[0];
        return (
          <div className={`summon-single-reveal ${skip ? "is-skipped" : ""}`} role="dialog" aria-label={`Resultado da invocação: ${hero.name}`}>
            <img src={singleAltar.url} alt="" className="summon-single-bg" />
            <div className="summon-reference-diamonds" aria-label={`${g.diamonds} diamantes`}>{compact(g.diamonds)}</div>
            <div className="summon-single-progress-fill" style={{ width: `${((g.stats.summons % 1000) / 1000) * 21.6}%` }} aria-hidden />
            <div className="summon-reference-progress">{g.stats.summons % 1000}/1000</div>
            <div className="summon-single-title">
              <p className="summon-reference-single-name">{hero.name}</p>
              <HeroStars baseStars={hero.stars} ascension={g.starAscend?.[hero.id] ?? 0} className="summon-reference-single-stars" />
            </div>
            <img src={hero.summonAsset ?? hero.battleAsset ?? hero.showcaseAsset ?? hero.portraitAsset} alt={hero.name} className="summon-single-hero" />
            <span className="sr-only">Nível 1 · +10 fragmentos</span>
            <div className="summon-single-actions">
              <button type="button" onClick={() => setResults(null)} className="summon-single-btn left-[17.3%]"><strong>Ok</strong></button>
              <button type="button" onClick={() => { setResults(null); perform(1); }} className="summon-single-btn left-[34.4%]"><strong>Convocar</strong><span>{compact(SUMMON_COST)} diamantes</span></button>
              <button type="button" onClick={() => { setResults(null); perform(10); }} className="summon-single-btn left-[51.5%]"><strong>Convocar 10</strong><span>{compact(SUMMON_COST * 10)} diamantes</span></button>
              <button type="button" onClick={() => { setResults(null); perform(100); }} className="summon-single-btn left-[68.6%]"><strong>Convocar 100</strong><span>{compact(SUMMON_COST * 100)} diamantes</span></button>
            </div>
            {message && <p role="status" className="summon-single-message">{message}</p>}
          </div>
        );
      })()}

      {results && results.length > 1 && (
        <div className={`summon-reference-results ${skip ? "is-skipped" : ""}`} role="dialog" aria-label="Resultado da invocação">
          <button type="button" onClick={() => setResults(null)} className="summon-reference-back">Voltar</button>
          <div className="summon-reference-grid">
            {results.map((hero, index) => <HeroCard key={`${hero.id}-${index}`} hero={hero} />)}
          </div>
          <button type="button" onClick={() => setResults(null)} className="reference-button summon-reference-again">Invocar novamente</button>
        </div>
      )}
    </LandscapeStage>
  );
}
