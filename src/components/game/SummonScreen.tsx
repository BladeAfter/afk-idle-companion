import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { actions, getGame, useGame } from "@/game/core/store";
import { SUMMON_COST } from "@/game/core/economy";
import { RARITY } from "@/game/core/rarity";
import type { HeroDef } from "@/game/heroes";
import { compact } from "@/lib/format";
import circle from "@/assets/ui/magic-circle.webp.asset.json";
import { LandscapeStage } from "./LandscapeStage";
import { GameArt } from "./GameArt";

const SUMMON_TYPES = [
  { id: "basic", name: "Convocação básica", note: "Em breve", tone: "basic", art: "amulet" },
  { id: "heroic", name: "Convocação heroica", note: `${SUMMON_COST} diamantes`, tone: "heroic", art: "oracle" },
  { id: "friend", name: "Convocação amiga", note: "Em breve", tone: "friend", art: "heroes" },
] as const;

export function SummonScreen() {
  const g = useGame();
  const [results, setResults] = useState<HeroDef[]>([]);
  const [busy, setBusy] = useState(false);
  const [skip, setSkip] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const summon = (count: number) => {
    if (busy) return;
    const cost = SUMMON_COST * count;
    if (getGame().diamonds < cost) {
      setMessage(`Diamantes insuficientes: são necessários ${compact(cost)}.`);
      return;
    }
    const pulled: HeroDef[] = [];
    for (let i = 0; i < count; i += 1) {
      const hero = actions.summon();
      if (hero) pulled.push(hero);
    }
    setMessage(null);
    setResults([]);
    setBusy(true);
    const reveal = () => { setResults(pulled); setBusy(false); };
    if (skip) reveal();
    else timer.current = setTimeout(reveal, 750);
  };

  const single = results.length === 1 ? results[0] : undefined;

  return (
    <LandscapeStage scene="summon" resources={false}>
      <header className="absolute inset-x-[2%] top-[2.5%] z-40 flex items-center justify-between">
        <Link to="/" aria-label="Voltar para Home" className="reference-circle-button grid h-[4.5cqw] w-[4.5cqw] place-items-center font-ui text-[3cqw] font-black leading-none">‹</Link>
        <div className="absolute left-1/2 flex h-[3.4cqw] -translate-x-1/2 items-center">
          <span className="reference-resource flex h-full min-w-[10cqw] items-center gap-[0.5cqw] rounded-full px-[1cqw] font-ui text-[1.1cqw] font-black">
            <GameArt name="diamond" className="h-[2.3cqw] w-[2.3cqw]" />{compact(g.diamonds)}
          </span>
          <span className="summon-progress relative ml-[0.7cqw] flex h-[2.1cqw] w-[19cqw] items-center overflow-hidden rounded-full font-ui text-[0.85cqw] font-black">
            <span className="summon-progress-fill absolute inset-y-0 left-0" style={{ width: `${Math.min(100, g.stats.summons / 10)}%` }} />
            <span className="relative z-10 w-full text-center">{g.stats.summons}/1000</span>
            <GameArt name="oracle" className="absolute -right-[1.2cqw] h-[4.2cqw] w-[4.2cqw]" />
          </span>
        </div>
        <div className="flex gap-[0.7cqw]">
          <Link to="/heroes" aria-label="Ver coleção de heróis" className="reference-circle-button grid h-[3.4cqw] w-[3.4cqw] place-items-center"><GameArt name="heroes" className="h-[2.6cqw] w-[2.6cqw]" /></Link>
          <button onClick={() => setMessage(`Cada invocação custa ${SUMMON_COST} diamantes e concede um herói e 10 fragmentos.`)} aria-label="Regras da invocação" className="reference-circle-button grid h-[3.4cqw] w-[3.4cqw] place-items-center"><GameArt name="oracle" className="h-[2.6cqw] w-[2.6cqw]" /></button>
        </div>
      </header>

      {!results.length && (
        <aside className="absolute left-[5%] top-[15%] z-20 flex w-[27%] flex-col gap-[1.2cqw]" aria-label="Tipos de convocação">
          {SUMMON_TYPES.map((type) => (
            <button
              key={type.id}
              data-tone={type.tone}
              className="summon-type relative flex h-[7.2cqw] items-center rounded-[1cqw] px-[1cqw] text-left"
              onClick={() => type.id === "heroic" ? setMessage("Convocação heroica selecionada.") : setMessage(`${type.name}: disponível em breve.`)}
              aria-label={`${type.name}, ${type.note}`}
            >
              <GameArt name={type.art} className="h-[6.2cqw] w-[6.2cqw] drop-shadow-xl" />
              <span className="min-w-0 flex-1">
                <b className="block font-display text-[1.05cqw] text-gold-soft">{type.name}</b>
                <span className="summon-type-cost mt-[0.45cqw] flex h-[1.8cqw] items-center justify-center gap-[0.4cqw] rounded-[0.35cqw] font-ui text-[0.9cqw] font-bold">
                  {type.id === "heroic" && <GameArt name="diamond" className="h-[1.35cqw] w-[1.35cqw]" />}{type.note}
                </span>
              </span>
              {type.id === "heroic" && <span className="summon-selected absolute -right-[0.35cqw] -top-[0.35cqw] h-[1.1cqw] w-[1.1cqw] rounded-full" />}
            </button>
          ))}
        </aside>
      )}

      <div className={`summon-circle pointer-events-none absolute left-[62%] top-[44%] z-10 h-[31cqw] w-[31cqw] -translate-x-1/2 -translate-y-1/2 ${busy ? "is-casting" : ""} ${results.length ? "is-revealing" : ""}`}>
        <img src={circle.url} alt="" aria-hidden className="summon-ring absolute inset-0 h-full w-full object-contain" />
        <img src={circle.url} alt="" aria-hidden className="summon-ring-inner absolute inset-[15%] h-[70%] w-[70%] object-contain" />
      </div>

      {busy && <p role="status" className="absolute left-[62%] top-[43%] z-30 -translate-x-1/2 font-display text-[1.4cqw] font-black text-gold-soft text-shadow-game">Invocando heróis...</p>}

      {single && (
        <section className="absolute inset-x-[29%] bottom-[22%] top-[12%] z-20 flex animate-fade-in flex-col items-center" aria-live="polite">
          <div className="relative z-20 text-center">
            <span className="summon-rarity inline-flex rounded-full px-[1.1cqw] py-[0.25cqw] font-display text-[1cqw] font-black">{RARITY[single.rarity].label}</span>
            <h1 className="mt-[0.3cqw] font-display text-[1.8cqw] font-black text-gold-soft text-shadow-game">{single.name}</h1>
            <div className="summon-stars font-ui text-[1.6cqw] tracking-[0.25cqw]">{"★".repeat(RARITY[single.rarity].stars)}</div>
          </div>
          <img src={single.battleAsset ?? single.showcaseAsset ?? single.portraitAsset} alt={single.name} className="summon-hero-reveal relative -mt-[1cqw] h-[25cqw] max-w-[30cqw] object-contain" />
          <p className="relative z-20 -mt-[1cqw] rounded-full bg-panel px-[1.2cqw] py-[0.35cqw] font-ui text-[0.9cqw] font-bold text-gold-soft">Herói obtido · +10 fragmentos</p>
        </section>
      )}

      {results.length > 1 && (
        <section className="summon-results absolute inset-x-[4%] bottom-[18%] top-[13%] z-20 flex animate-fade-in items-center justify-center" aria-live="polite">
          <div className={`grid justify-center gap-[0.7cqw] ${results.length > 10 ? "w-full grid-cols-[repeat(20,minmax(0,1fr))]" : "w-auto grid-cols-5"}`}>
            {results.map((hero, index) => (
              <article key={`${hero.id}-${index}`} className={`summon-result-card relative overflow-hidden rounded-[0.6cqw] ${results.length > 10 ? "w-[3.2cqw]" : "w-[8.2cqw]"}`}>
                <img src={hero.portraitAsset} alt={hero.name} className="aspect-[0.82] w-full object-contain" />
                <span className="absolute inset-x-0 bottom-0 truncate bg-panel px-[0.25cqw] py-[0.15cqw] text-center font-ui text-[0.62cqw] font-bold text-gold-soft">{hero.name} · {RARITY[hero.rarity].label}</span>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="absolute inset-x-[3%] bottom-[3%] z-40 flex items-end justify-center gap-[1.2cqw]">
        {results.length > 0 && <button onClick={() => setResults([])} className="reference-button h-[3.7cqw] w-[11cqw] rounded-[0.35cqw] font-display text-[1.05cqw] font-black">Ok</button>}
        <label className="mr-[1cqw] flex cursor-pointer items-center gap-[0.5cqw] pb-[1.1cqw] font-ui text-[0.85cqw] font-bold text-gold-soft text-shadow-game">
          <input type="checkbox" checked={skip} onChange={(event) => setSkip(event.target.checked)} className="h-[1.25cqw] w-[1.25cqw] accent-[var(--gold)]" />Pular cena
        </label>
        {[1, 10, 100].map((count) => (
          <button key={count} disabled={busy} onClick={() => summon(count)} className="reference-button flex h-[3.7cqw] min-w-[13cqw] items-center justify-center gap-[0.5cqw] rounded-[0.35cqw] px-[1cqw] font-display text-[1.05cqw] font-black disabled:opacity-60">
            <GameArt name="diamond" className="h-[1.8cqw] w-[1.8cqw]" />
            <span>{count === 1 ? "Invocar" : `Invocar ${count}`}<small className="ml-[0.45cqw] font-ui text-[0.75cqw]">{compact(SUMMON_COST * count)}</small></span>
          </button>
        ))}
      </div>

      {message && (
        <button onClick={() => setMessage(null)} className="summon-message absolute bottom-[13%] left-1/2 z-50 -translate-x-1/2 rounded-full px-[1.5cqw] py-[0.6cqw] font-ui text-[0.9cqw] font-bold text-gold-soft" role="status">{message}</button>
      )}
    </LandscapeStage>
  );
}
