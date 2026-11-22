import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { heroById, power } from "@/game/heroes";
import { actions, previewHeroStars, replaceGame, scaledHero, useGame, type GameState } from "@/game/core/store";
import { ascendHeroStarsCloud } from "@/lib/ascension.functions";
import { MAX_HERO_STARS, currentStars, starAscensionCost, starMultiplier, starTier } from "@/game/core/stars";
import { compact } from "@/lib/format";
import { LandscapeStage } from "./LandscapeStage";
import { HeroStars } from "./HeroStars";
import { GameArt } from "./GameArt";
import { heroScene } from "@/game/heroes/heroScenes";
import ringOuter from "@/assets/landscape/summon-ring-outer.png.asset.json";
import ringInner from "@/assets/landscape/summon-ring-inner.png.asset.json";

export function AscensionScreen({ heroId }: { heroId: string }) {
  const g = useGame();
  const base = heroById(heroId);
  const [burst, setBurst] = useState(0);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const requestId = useRef<string | null>(null);
  const cloudAscend = useServerFn(ascendHeroStarsCloud);
  const hero = useMemo(() => base ? scaledHero(base) : null, [base, g]);
  if (!base || !hero) return <LandscapeStage scene="summon" title="Ascensão" back><div className="reference-panel absolute inset-[20%] grid place-items-center"><p>Herói não encontrado.</p><Link to="/heroes" className="reference-button mt-4">Ver coleção</Link></div></LandscapeStage>;

  const stars = currentStars(base.stars, g.starAscend[base.id]);
  const tier = starTier(stars);
  const next = Math.min(MAX_HERO_STARS, stars + 1);
  const nextHero = previewHeroStars(base, next);
  const cost = starAscensionCost(stars);
  const fragments = g.shards[base.id] ?? 0;
  const enough = !!cost && fragments >= cost.fragments && g.gold >= cost.gold;
  const progress = cost ? Math.min(100, (fragments / cost.fragments) * 100) : 100;

  const ascend = async () => {
    if (pending) return;
    if (!enough) { setMessage(stars >= MAX_HERO_STARS ? "Este herói alcançou o nível Supremo." : "Fragmentos ou ouro insuficientes."); return; }
    setPending(true);
    try {
      const initData = window.Telegram?.WebApp?.initData;
      if (initData) {
        requestId.current ??= crypto.randomUUID();
        const result = await cloudAscend({ data: { initData, heroId: base.id, expectedStars: stars, requestId: requestId.current } });
        replaceGame(JSON.parse(result.data) as Partial<GameState>);
      } else if (!actions.ascendStars(base.id)) throw new Error("Ascension failed");
      requestId.current = null;
      setBurst((n) => n + 1);
      setMessage(`${base.name} alcançou ${stars + 1} estrelas · ${starTier(stars + 1).name}!`);
    } catch {
      setMessage("Não foi possível ascender agora. Tente novamente sem fechar esta tela.");
    } finally { setPending(false); }
  };

  const scene = heroScene(base.id, base.element);
  return (
    <div className="reference-viewport">
      <main className="reference-stage tw asc" aria-label="Ascensão de Estrelas">
        <img src={scene.image} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className="asc-shade" aria-hidden />
        <header className="tw-top">
          <Link to="/heroes" className="tw-round" aria-label="Voltar"><span className="tw-arrow" aria-hidden /></Link>
          <h1>Ascensão de Estrelas</h1>
        </header>
        <div className="tw-res">
          <span><GameArt name="gold" />{compact(g.gold)}<b>+</b></span>
          <span><GameArt name="diamond" />{compact(g.diamonds)}<b>+</b></span>
        </div>
        <div className={`asc-stage tier-${stars}`} style={{ "--star-color": tier.color } as CSSProperties}>
          <div className="asc-ring" aria-hidden><img src={ringOuter.url} alt="" /><img src={ringInner.url} alt="" /></div>
          <div className="asc-identity"><h2>{base.name}</h2><HeroStars baseStars={base.stars} ascension={g.starAscend[base.id] ?? 0} /></div>
          <img src={base.battleAsset ?? base.showcaseAsset ?? base.portraitAsset} alt={base.name} className="asc-hero" />
          <span className="asc-tier">{tier.name} · {Math.round(starMultiplier(stars) * 100)}% dos atributos base</span>
        </div>
        <section className="tw-panel asc-panel" aria-label="Prévia dos atributos">
          <div className="asc-head"><span>Atributos</span><strong>{stars}★ → {stars >= MAX_HERO_STARS ? "MAX" : `${next}★`}</strong></div>
          <StatRow label="Poder" current={power(hero)} next={stars >= MAX_HERO_STARS ? null : power(nextHero)} />
          <StatRow label="Vida" current={hero.maxHp} next={stars >= MAX_HERO_STARS ? null : nextHero.maxHp} />
          <StatRow label="Ataque" current={hero.attack} next={stars >= MAX_HERO_STARS ? null : nextHero.attack} />
          <StatRow label="Defesa" current={hero.defense} next={stars >= MAX_HERO_STARS ? null : nextHero.defense} />
          <StatRow label="Velocidade" current={hero.speed} next={stars >= MAX_HERO_STARS ? null : nextHero.speed} />
          <div className="asc-frag"><span>Fragmentos</span><strong>{compact(fragments)} / {cost ? compact(cost.fragments) : "MAX"}</strong></div>
          <div className="asc-track"><span style={{ width: `${progress}%` }} /></div>
          {cost && <p className="asc-cost">Custo: {cost.fragments} fragmentos + {compact(cost.gold)} ouro</p>}
          <button type="button" className="tw-go asc-go" disabled={!enough || pending} onClick={ascend}>{pending ? "ASCENDENDO..." : stars >= MAX_HERO_STARS ? "SUPREMO" : "ASCENDER"}</button>
          <p className="asc-msg" role="status">{message || (enough ? `Próximo estágio: ${starTier(next).name}` : "Obtenha fragmentos em invocações, missões e eventos.")}</p>
        </section>
        {burst > 0 && <div key={burst} className="ascension-success" aria-hidden><span>{stars}★</span><strong>ASCENSÃO</strong></div>}
      </main>
    </div>
  );
}

function StatRow({ label, current, next }: { label: string; current: number; next: number | null }) {
  return <div className="asc-row"><span>{label}</span><strong>{compact(current)}</strong>{next !== null && <b>→ {compact(next)} <small>+{compact(next - current)}</small></b>}</div>;
}
