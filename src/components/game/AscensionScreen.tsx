import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { RARITY, currentRarity } from "@/game/core/rarity";
import awakenScene from "@/assets/landscape/awaken-scene.webp.asset.json";
import { actions, flushCloudEconomy, previewHeroStars, replaceGame, scaledHero, useGame, type GameState } from "@/game/core/store";
import { ascendHeroStarsCloud } from "@/lib/ascension.functions";
import { MAX_HERO_STARS, currentStars, starAscensionCost, starTier } from "@/game/core/stars";
import { compact } from "@/lib/format";
import { LandscapeStage } from "./LandscapeStage";
import { GameArt, type GameArtName } from "./GameArt";
import { combatClass } from "@/game/core/heroClasses";

export function AscensionScreen({ heroId }: { heroId: string }) {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const base = heroById(heroId);
  const [burst, setBurst] = useState(0);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const requestId = useRef<string | null>(null);
  const cloudAscend = useServerFn(ascendHeroStarsCloud);
  const hero = useMemo(() => base ? scaledHero(base) : null, [base, g]);
  if (!base || !hero) return <LandscapeStage scene="summonPortrait" title={uiT("ui.awaken")} back><div className="reference-panel absolute inset-[20%] grid place-items-center"><p>{uiT("ui.hero_missing")}</p><Link to="/heroes" className="reference-button mt-4">{uiT("pf.view_collection")}</Link></div></LandscapeStage>;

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
        await flushCloudEconomy();
        requestId.current ??= crypto.randomUUID();
        const result = await cloudAscend({ data: { initData, heroId: base.id, expectedStars: stars, requestId: requestId.current } });
        replaceGame(JSON.parse(result.data) as Partial<GameState>);
      } else if (!actions.ascendStars(base.id)) throw new Error("Ascension failed");
      requestId.current = null;
      setBurst((n) => n + 1);
      setMessage(`${base.name} alcançou ${stars + 1} estrelas · ${starTier(stars + 1).name}!`);
    } catch {
      setMessage(uiT("temple.asc_failed"));
    } finally { setPending(false); }
  };

  const max = stars >= MAX_HERO_STARS;
  const idx = ALL_HEROES.findIndex((h) => h.id === base.id);
  const prevId = ALL_HEROES[(idx - 1 + ALL_HEROES.length) % ALL_HEROES.length]!.id;
  const nextId = ALL_HEROES[(idx + 1) % ALL_HEROES.length]!.id;
  const rarity = RARITY[currentRarity(base.rarity, g.ascend[base.id] ?? 0)];
  const track = Array.from({ length: 5 }, (_, i) => Math.min(MAX_HERO_STARS, Math.max(1, stars - 2) + i)).filter((v, i, a) => a.indexOf(v) === i);
  const Stars = ({ n, color }: { n: number; color: string }) => <span className="aw-stars" style={{ color }}>{"★".repeat(Math.min(n, 5))}{n > 5 && <small>+{n - 5}</small>}</span>;
  return (
    <div className="reference-viewport">
      <main className="reference-stage aw" aria-label={uiT("ui.awaken")}>
        <img src={awakenScene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <header className="aw-top">
          <Link to="/heroes" className="aw-back" aria-label={uiT("pf.back")}><span aria-hidden>‹</span></Link>
          <h1><GameArt name="oracle" className="aw-crest" />{uiT("ui.awaken")}<span className="aw-help" aria-hidden>?</span></h1>
          <div className="aw-res">
            <span><GameArt name="gold" />{compact(g.gold)}<b>+</b></span>
            <span><GameArt name="diamond" />{compact(g.diamonds)}<b>+</b></span>
          </div>
          <Link to="/" className="aw-back aw-home" aria-label={uiT("nav.home")}><GameArt name="home" className="aw-home-art" /></Link>
        </header>
        <nav className="aw-menu" aria-label={uiT("ui.hero_sections")}>
          {([["Info", "heroes"], ["Equip.", "armor"], ["Habilidade", "oracle"]] as const).map(([l, a]) => <Link key={l} to="/heroes" className="aw-tab"><GameArt name={a} className="aw-tab-art" />{l}</Link>)}
          <span className="aw-tab is-active" aria-current="page"><GameArt name="swords" className="aw-tab-art" />{uiT("ui.awaken")}</span>
        </nav>
        <section className="aw-center" style={{ "--star-color": tier.color } as CSSProperties}>
          <div className="aw-name"><h2>{base.name}</h2><Stars n={stars} color={tier.color} /><div className="aw-tags"><b style={{ background: rarity.color }}>{rarity.label}</b><span>{uiT(`class.${combatClass(base)}`)}</span></div></div>
          <img src={base.battleAsset ?? base.showcaseAsset ?? base.portraitAsset} alt={base.name} className="aw-hero" onError={(e) => { const img = e.currentTarget; if (img.dataset["fallback"]) return; img.dataset["fallback"] = "1"; img.src = base.portraitAsset; }} />
          <Link to="/ascension/$heroId" params={{ heroId: prevId }} className="aw-arrow is-left" aria-label={uiT("temple.prev")}>‹</Link>
          <Link to="/ascension/$heroId" params={{ heroId: nextId }} className="aw-arrow is-right" aria-label={uiT("temple.next")}>›</Link>
          <div className="aw-track">{track.map((n) => <span key={n} className={n === stars ? "is-cur" : n > stars ? "is-lock" : ""}>{n > stars && <GameArt name="lock" className="aw-lock" />}<Stars n={n} color={n > stars ? "#cfd3dc" : starTier(n).color} /></span>)}</div>
        </section>
        <section className="aw-panel" aria-label={uiT("ui.awaken_panel")}>
          <div className="aw-wings" aria-hidden><i /></div><h3>{uiT("ui.awaken")}</h3>
          <div className="aw-evo"><Stars n={stars} color={tier.color} /><i>»»</i>{max ? <strong>{uiT("hd.max")}</strong> : <Stars n={next} color={starTier(next).color} />}</div>
          <h4>{uiT("ui.awaken_bonus")}</h4>
          <div className="aw-table">
            <StatRow art="swords" label={uiT("tower.team_power")} current={power(hero)} next={max ? null : power(nextHero)} />
            <StatRow art="amulet" label={uiT("tower.hp")} current={hero.maxHp} next={max ? null : nextHero.maxHp} />
            <StatRow art="weapon" label={uiT("hd.attack")} current={hero.attack} next={max ? null : nextHero.attack} />
            <StatRow art="armor" label={uiT("hd.defense")} current={hero.defense} next={max ? null : nextHero.defense} />
            <StatRow art="boots" label={uiT("hd.speed")} current={hero.speed} next={max ? null : nextHero.speed} />
          </div>
          <h4>{uiT("temple.materials")}</h4>
          <div className="aw-mats">
            <div><img src={base.portraitAsset} alt={uiT("ui.shards")} /><span className={cost && fragments >= cost.fragments ? "ok" : "no"}>{compact(fragments)}/{cost ? compact(cost.fragments) : "—"}</span></div>
            <div><GameArt name="gold" /><span className={cost && g.gold >= cost.gold ? "ok" : "no"}>{cost ? compact(cost.gold) : "—"}</span></div>
          </div>
          <button type="button" className="aw-go" disabled={!enough || pending} onClick={ascend}><span aria-hidden className="aw-up">⬆</span>{pending ? uiT("temple.ascending") : max ? uiT("temple.max_stars") : uiT("ui.awaken")}</button>
          {message && <p className="aw-msg" role="status">{message}</p>}
        </section>
        {burst > 0 && <div key={burst} className="ascension-success" aria-hidden><span>{stars}★</span><strong>{uiT("ui.awaken")}</strong></div>}
      </main>
    </div>
  );
}

function StatRow({ art, label, current, next }: { art: GameArtName; label: string; current: number; next: number | null }) {
  const {t:uiT}=useInterfaceLanguage();
  const pct = next !== null && current > 0 ? ((next - current) / current) * 100 : 0;
  return <div className="aw-row"><span><GameArt name={art} className="aw-row-art" />{label}</span><strong>{compact(current)}</strong><i>➜</i><b>{next !== null ? compact(next) : uiT("hd.max")}</b><small>{next !== null ? `(+${pct.toFixed(1).replace(".", ",")}%)` : ""}</small></div>;
}
