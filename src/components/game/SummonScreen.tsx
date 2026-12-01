import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { actions, useGame } from "@/game/core/store";
import { SUMMON_COST } from "@/game/core/economy";
import { HeroStars } from "./HeroStars";
import { compact } from "@/lib/format";
import { ALL_HEROES, type HeroDef } from "@/game/heroes";
import ringOuter from "@/assets/landscape/summon-ring-outer.png.asset.json";
import ringInner from "@/assets/landscape/summon-ring-inner.png.asset.json";
import summonPortrait from "@/assets/landscape/summon-portrait.webp.asset.json";
import { HeroCard } from "./HeroCard";
import { LandscapeStage } from "./LandscapeStage";
import { useI18n } from "@/i18n";

type SummonType = "basic" | "heroic" | "friendship";

const TYPES: { id: SummonType; name: string; shortName: string; note: string; top: string }[] = [
  { id: "basic", name: "summon.basic", shortName: "summon.basic_short", note: "", top: "17.5%" },
  { id: "heroic", name: "summon.heroic", shortName: "summon.heroic_short", note: "summon.per_hero", top: "38%" },
  { id: "friendship", name: "summon.friend", shortName: "summon.friend_short", note: "", top: "60%" },
];

export function SummonScreen() {
  const g = useGame();
  const { t } = useI18n();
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
      setMessage(t("summon.sealed"));
      return;
    }
    const total = SUMMON_COST * count;
    if (g.diamonds < total) {
      setMessage(t("summon.no_diamonds", { n: compact(total - g.diamonds) }));
      return;
    }
    const heroes: HeroDef[] = [];
    for (let i = 0; i < count; i += 1) {
      const hero = actions.summon();
      if (hero) heroes.push(hero);
    }
    if (!heroes.length) {
      setMessage(t("summon.failed"));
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
    setMessage(type === "heroic" ? "" : t("summon.soon"));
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
    <LandscapeStage scene="summonPortrait" portraitScene="summonPortrait" resources={false} label={t("summon.title")} portrait stageClassName="summon-portrait-stage">
      <div className="summon-portrait-topbar">
        <Link to="/" aria-label={t("common.back_home")} className="reference-hotspot left-[4.3%] top-[0.8%] h-[10%] w-[6%]"><span className="summon-portrait-control-label">‹</span></Link>
        <div className="summon-reference-diamonds" aria-label={t("summon.diamonds", { n: g.diamonds })}>{compact(g.diamonds)}</div>
        <div className="summon-reference-progress-fill" style={{ width: `${((g.stats.summons % 1000) / 1000) * 21.6}%` }} aria-hidden />
        <div className="summon-reference-progress">{g.stats.summons % 1000}/1000</div>
        <Link to="/heroes" aria-label={t("summon.collection")} className="reference-hotspot left-[81.8%] top-[0.8%] h-[10%] w-[5%]"><span className="summon-portrait-control-label">{t("nav.heroes")}</span></Link>
        <button onClick={() => setMessage(t("summon.info_text", { n: SUMMON_COST }))} aria-label={t("summon.info")} className="reference-hotspot left-[86.9%] top-[0.8%] h-[10%] w-[5%]"><span className="summon-portrait-control-label">Info</span></button>
        <button onClick={() => setMessage(t("summon.help_text"))} aria-label={t("summon.help")} className="reference-hotspot left-[92%] top-[0.8%] h-[10%] w-[5%]"><span className="summon-portrait-control-label">{t("summon.help_short")}</span></button>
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
            <strong><span className="summon-type-full-name">{t(type.name)}</span><span className="summon-type-short-name">{t(type.shortName)}</span></strong>
            <span className="summon-reference-counter">0</span>
            {type.note && <small>{t(type.note, { n: SUMMON_COST })}</small>}
          </button>
        ))}
      </div>

      <section className="summon-portrait-circle-zone" aria-label={t("summon.circle")}>
        <div className={`summon-reference-circle ${casting ? "is-casting" : ""}`} aria-hidden>
          <div className="summon-reference-core" />
          <img src={ringOuter.url} alt="" className="summon-reference-ring-outer" />
          <img src={ringInner.url} alt="" className="summon-reference-ring-inner" />
        </div>
        {featured && <Link to="/heroes" aria-label={t("summon.featured", { name: featured.name })} className="summon-reference-feature">
          <span className="summon-reference-feature-up">UP</span>
          <span className="summon-reference-feature-plus" aria-hidden>+</span>
          <img src={featured.portraitAsset} alt={featured.name} />
          <HeroStars baseStars={featured.stars} ascension={g.starAscend?.[featured.id] ?? 0} className="summon-reference-feature-stars" />
          <strong>{g.stats.summons % 500}/500</strong>
        </Link>}
      </section>

      <button type="button" onClick={toggleSkip} aria-pressed={skip} className="summon-reference-skip">
        <span aria-hidden>{skip ? "✓" : ""}</span><strong>{t("summon.skip")}</strong>
      </button>

      <div className="summon-portrait-actions">
        <button type="button" disabled={casting} onClick={() => perform(1)} className="summon-reference-action left-[36.8%]">
          <strong>{t("summon.summon")}</strong><span>{t("summon.diamonds", { n: compact(SUMMON_COST) })}</span>
        </button>
        <button type="button" disabled={casting} onClick={() => perform(10)} className="summon-reference-action left-[55%]">
          <strong>{t("summon.summon_n", { n: 10 })}</strong><span>{t("summon.diamonds", { n: compact(SUMMON_COST * 10) })}</span>
        </button>
        <button type="button" disabled={casting} onClick={() => perform(100)} className="summon-reference-action left-[73.4%]">
          <strong>{t("summon.summon_n", { n: 100 })}</strong><span>{t("summon.diamonds", { n: compact(SUMMON_COST * 100) })}</span>
        </button>
      </div>

      {message && <p role="status" className="summon-reference-message">{message}</p>}

      {results && results.length === 1 && results[0] && (() => {
        const hero = results[0];
        return (
          <div className={`summon-single-reveal ${skip ? "is-skipped" : ""}`} role="dialog" aria-label={t("summon.result_of", { name: hero.name })}>
            <img src={summonPortrait.url} alt="" className="summon-single-bg" />
            <div className="summon-reference-diamonds" aria-label={t("summon.diamonds", { n: g.diamonds })}>{compact(g.diamonds)}</div>
            <div className="summon-single-progress-fill" style={{ width: `${((g.stats.summons % 1000) / 1000) * 21.6}%` }} aria-hidden />
            <div className="summon-reference-progress">{g.stats.summons % 1000}/1000</div>
            <div className="summon-single-title">
              <p className="summon-reference-single-name">{hero.name}</p>
              <HeroStars baseStars={hero.stars} ascension={g.starAscend?.[hero.id] ?? 0} className="summon-reference-single-stars" />
            </div>
            <img
              src={hero.summonAsset ?? hero.battleAsset ?? hero.showcaseAsset ?? hero.portraitAsset}
              alt={hero.name}
              className="summon-single-hero"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset["fallback"]) return;
                img.dataset["fallback"] = "1";
                img.src = hero.portraitAsset;
              }}
            />
            <span className="sr-only">{t("summon.reveal_note")}</span>
            <div className="summon-single-actions">
              <button type="button" onClick={() => setResults(null)} className="summon-single-btn left-[17.3%]"><strong>Ok</strong></button>
              <button type="button" onClick={() => { setResults(null); perform(1); }} className="summon-single-btn left-[34.4%]"><strong>{t("summon.summon")}</strong><span>{t("summon.diamonds", { n: compact(SUMMON_COST) })}</span></button>
              <button type="button" onClick={() => { setResults(null); perform(10); }} className="summon-single-btn left-[51.5%]"><strong>{t("summon.summon_n", { n: 10 })}</strong><span>{t("summon.diamonds", { n: compact(SUMMON_COST * 10) })}</span></button>
              <button type="button" onClick={() => { setResults(null); perform(100); }} className="summon-single-btn left-[68.6%]"><strong>{t("summon.summon_n", { n: 100 })}</strong><span>{t("summon.diamonds", { n: compact(SUMMON_COST * 100) })}</span></button>
            </div>
            {message && <p role="status" className="summon-single-message">{message}</p>}
          </div>
        );
      })()}

      {results && results.length > 1 && (
        <div className={`summon-reference-results ${skip ? "is-skipped" : ""}`} role="dialog" aria-label={t("summon.result")}>
          <button type="button" onClick={() => setResults(null)} className="summon-reference-back">{t("common.back")}</button>
          <div className="summon-reference-grid">
            {results.map((hero, index) => <HeroCard key={`${hero.id}-${index}`} hero={hero} />)}
          </div>
          <button type="button" onClick={() => setResults(null)} className="reference-button summon-reference-again">{t("summon.again")}</button>
        </div>
      )}
    </LandscapeStage>
  );
}
