import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Info } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { actions, performTutorialAction, useGame } from "@/game/core/store";
import { heroById } from "@/game/heroes";
import { Button } from "@/components/ui/button";
import { summonPrice } from "@/game/core/economy";
import { friendshipCost } from "@/game/core/friendship";
import { GameArt } from "./GameArt";
import { HeroStars } from "./HeroStars";
import { compact } from "@/lib/format";
import { ALL_HEROES, type HeroDef } from "@/game/heroes";
import ringOuter from "@/assets/landscape/summon-ring-outer.png.asset.json";
import ringInner from "@/assets/landscape/summon-ring-inner.png.asset.json";
import heartAsset from "@/assets/summon/friend-heart.png.asset.json";
import { SummonResult } from "./SummonResult";
import { LandscapeStage } from "./LandscapeStage";
import { useI18n } from "@/i18n";
import { useFriendship } from "./useFriendship";
import { FriendshipBalance, FriendshipDialog } from "./FriendshipDialog";
import { SummonOddsDialog } from "./SummonOddsDialog";
import { useSummonConfig } from "@/game/core/summonClient";
import { activeBannerRule } from "@/game/core/summonSystem";
import "@/styles/friendship.css";

type SummonType = "basic" | "heroic" | "friendship";
type DrawCount = 1 | 5 | 10;

const TYPES: { id: SummonType; name: string; shortName: string; art: HeroDef | undefined }[] = [
  { id: "basic", name: "summon.basic", shortName: "summon.basic_short", art: ALL_HEROES.find((hero) => hero.rarity === "n") },
  { id: "heroic", name: "summon.heroic", shortName: "summon.heroic_short", art: ALL_HEROES.find((hero) => hero.id === "bc-yuno") ?? ALL_HEROES[0] },
  { id: "friendship", name: "summon.friend", shortName: "summon.friend_short", art: ALL_HEROES.find((hero) => hero.id === "clover-17") ?? ALL_HEROES[1] },
];

export function SummonScreen() {
  const g = useGame();
  const { t, n, locale } = useI18n();
  const summonConfig = useSummonConfig();
  const [activeType, setActiveType] = useState<SummonType>(g.tutorial && !g.tutorial.starterClaimedAt ? "basic" : "heroic");
  const [oddsOpen, setOddsOpen] = useState(false);
  const [starterBusy, setStarterBusy] = useState(false);
  const [starterReveal, setStarterReveal] = useState(false);
  const showStarter = activeType === "basic" && g.tutorial && (g.tutorial.starterClaimedAt === null || (!g.tutorial.completed.includes("formation") && !starterReveal));
  const [results, setResults] = useState<HeroDef[] | null>(null);
  const [message, setMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [skip, setSkip] = useState(false);
  const [casting, setCasting] = useState(false);
  const submitting = useRef(false);
  const timer = useRef<number | null>(null);
  const pending = useRef<HeroDef[] | null>(null);

  const friend = useFriendship({ enabled: activeType === "friendship", skip });
  const isFriend = activeType === "friendship";
  const activeRule = activeBannerRule(summonConfig.modes[activeType]);
  const featured = ALL_HEROES.find(hero => hero.id === activeRule.featuredHeroId);
  const pityRarity = activeType === "heroic" ? "lr" : "sr";
  const pityTarget = activeRule.pity[pityRarity];
  const pityCurrent = Math.min(pityTarget, g.summonPity?.[activeType]?.[pityRarity] ?? 0);

  useEffect(() => {
    if (g.tutorial && !g.tutorial.completed.includes("formation")) setActiveType("basic");
  }, [g.tutorial?.starterClaimedAt, g.tutorial?.completed]);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const drawOptions: DrawCount[] = activeType === "basic" ? [1, 10] : [1, 5, 10];

  const perform = async (count: DrawCount) => {
    if (casting || submitting.current) return;
    if (activeType === "friendship") {
      setMessage(t("summon.sealed"));
      return;
    }
    const option = summonPrice(activeType, count);
    if (!option) return;
    const balance = g[option.currency];
    if (balance < option.cost) {
      setMessage(option.currency === "gold" ? t("hd.no_gold") : t("summon.no_diamonds", { n: compact(option.cost - balance) }));
      return;
    }
    submitting.current = true;
    setCasting(true);
    const heroes = await actions.summonMany(count, activeType).catch(() => []);
    submitting.current = false;
    if (!heroes.length) {
      setCasting(false);
      setMessage(t("summon.failed"));
      return;
    }
    setMessage("");
    if (skip) {
      setCasting(false);
      setResults(heroes);
      return;
    }
    pending.current = heroes;
    timer.current = window.setTimeout(() => {
      setResults(heroes);
      pending.current = null;
      setCasting(false);
      timer.current = null;
    }, 1400);
  };

  const selectType = (type: SummonType) => {
    if (casting || friend.casting) return;
    setActiveType(type);
    setMessage("");
  };

  const toggleSkip = () => {
    const next = !skip;
    setSkip(next);
    friend.flushPending();
    if (next && pending.current) {
      if (timer.current !== null) window.clearTimeout(timer.current);
      setResults(pending.current);
      pending.current = null;
      setCasting(false);
      timer.current = null;
    }
  };

  if (results?.length) {
    return <SummonResult heroes={results} ascensions={g.ascend ?? {}} starAscensions={g.starAscend ?? {}} onConfirm={() => setResults(null)} />;
  }

  if (friend.heroes?.length) {
    return <div className="friend-result"><SummonResult heroes={friend.heroes} ascensions={g.ascend ?? {}} starAscensions={g.starAscend ?? {}} onConfirm={() => { friend.setHeroes(null); void friend.run("list"); }} /></div>;
  }

  return (
    <LandscapeStage scene="summonPortrait" portraitScene="summonPortrait" resources={false} label={t("summon.sanctuary")} portrait stageClassName="summon-portrait-stage">
      <div className="summon-portrait-topbar">
        <Link to="/" aria-label={t("common.back_home")} className="summon-header-back">‹</Link>
        <h1>{t("summon.sanctuary")}</h1>
        <div className="summon-header-menu">
          <button type="button" className="summon-menu-trigger" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen((open) => !open)}>{t("summon.menu")} <span aria-hidden>⌄</span></button>
          {menuOpen && <div className="summon-menu-popover" role="menu">
            <Link to="/heroes" role="menuitem" onClick={() => setMenuOpen(false)}>{t("nav.heroes")}</Link>
            <button type="button" role="menuitem" onClick={() => {
              setMenuOpen(false);
              setOddsOpen(true);
            }}>{t("summon.info")}</button>
            <button type="button" role="menuitem" onClick={() => {
              setMenuOpen(false);
              if (isFriend) friend.setModal("info");
              else setMessage(t("summon.help_text"));
            }}>{t("summon.help_short")}</button>
          </div>}
        </div>
        <div className="summon-resources" aria-label={t("summon.resources")}>
          {isFriend ? (
            <span className="summon-friend-resource"><FriendshipBalance f={friend} /></span>
          ) : activeType === "basic" ? (
            <span className="summon-res-card is-gold" title={t("temple.gold")} aria-label={`${t("temple.gold")}: ${n(g.gold)}`}>
              <GameArt name="gold" className="summon-balance-art" />
              <b dir="ltr">{n(g.gold)}</b>
            </span>
          ) : (
            <span className="summon-res-card is-diamond" title={t("temple.diamonds")} aria-label={t("summon.diamonds", { n: g.diamonds })}>
              <GameArt name="diamond" className="summon-balance-art" />
              <b dir="ltr">{n(g.diamonds)}</b>
            </span>
          )}
          {pityTarget > 0 && <span className="summon-counter"><i style={{ width: (pityCurrent / pityTarget * 100) + "%" }} aria-hidden /><b>{pityCurrent}/{pityTarget}</b></span>}
        </div>
      </div>

      <div className="summon-reference-types">
        {TYPES.map((type) => (
          <div className="summon-type-slot" key={type.id}>
            <button
              type="button"
              onClick={() => selectType(type.id)}
              aria-label={t(type.name)}
              aria-pressed={activeType === type.id}
              className={`summon-reference-type is-${type.id}`}
              data-type={type.id}
            >
              <span className="summon-type-copy"><strong>{t(type.shortName)}</strong></span>
              {type.art && <img src={type.art.summonAsset ?? type.art.portraitAsset} alt="" aria-hidden className="summon-type-hero" />}
            </button>
            <button type="button" className="summon-type-info" aria-label={t("summon.odds_open", { mode: t(type.shortName) })} onClick={() => { selectType(type.id); setOddsOpen(true); }}><Info /></button>
          </div>
        ))}
      </div>

      {isFriend ? (
        <section className="summon-portrait-circle-zone" aria-label={t("summon.circle")}>
          <div className={`summon-reference-heart ${friend.casting ? "is-casting" : ""}`}>
            <span className="summon-reference-heart-glow" aria-hidden />
            <img src={heartAsset.url} alt="" className="summon-reference-heart-art" />
            <span className="summon-reference-heart-sparks" aria-hidden>
              {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}
            </span>
          </div>
        </section>
      ) : (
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
            {pityTarget > 0 && <strong>{pityCurrent}/{pityTarget}</strong>}
          </Link>}
        </section>
      )}

      <button type="button" onClick={toggleSkip} aria-pressed={skip} className="summon-reference-skip">
        <span aria-hidden>{skip ? "✓" : ""}</span><strong>{t("summon.skip")}</strong>
      </button>

      <div className={isFriend || drawOptions.length === 2 ? "summon-portrait-actions has-two" : "summon-portrait-actions"} style={{ gridTemplateColumns: "repeat(" + (showStarter ? 1 : isFriend ? 2 : drawOptions.length) + ", minmax(0, 1fr))" }}>
        {showStarter ? <Button variant="ghost" data-tutorial="starter-summon" className="summon-reference-action" disabled={starterBusy} onClick={async () => {
          setStarterBusy(true);
          try {
            const tutorial = await performTutorialAction("starter");
            const heroes = (tutorial?.starterHeroIds ?? []).flatMap(id => { const hero = heroById(id); return hero ? [hero] : []; });
            if (heroes.length === 5) { setStarterReveal(true); setResults(heroes); }
          } catch { setMessage(t("tutorial.failed")); }
          finally { setStarterBusy(false); }
        }}><strong>{t(starterBusy ? "tutorial.pending" : g.tutorial?.starterClaimedAt ? "tutorial.replay" : "tutorial.free")}</strong><span className="summon-action-cost">{t("tutorial.gift")}</span></Button> : isFriend ? ([1, 10] as const).map((count) => (
          <button key={count} type="button" disabled={friend.busy || friend.casting} onClick={() => void friend.summon(count)} className="summon-reference-action is-friend">
            <strong>{count === 1 ? t("summon.summon") : t("summon.summon_n", { n: count })}</strong>
            <span className="summon-action-cost"><img src={heartAsset.url} alt="" className="summon-cost-art is-heart" /><b>{friendshipCost(count).toLocaleString(locale)}</b></span>
          </button>
        )) : drawOptions.map((count) => {
          const option = summonPrice(activeType === "basic" ? "basic" : "heroic", count);
          if (!option) return null;
          return <button key={count} type="button" disabled={casting} onClick={() => void perform(count)} className="summon-reference-action">
            <strong>{count === 1 ? t("summon.summon") : t("summon.summon_n", { n: count })}</strong>
            <span className="summon-action-cost"><GameArt name={option.currency === "gold" ? "gold" : "diamond"} className="summon-cost-art" /><b>{option.cost.toLocaleString(locale)}</b></span>
          </button>;
        })}
      </div>

      {message && <p role="status" className="summon-reference-message">{message}</p>}
      {friend.message && <p role="status" className="summon-reference-message">{friend.message}</p>}

      <FriendshipDialog f={friend} />
      <SummonOddsDialog mode={activeType} open={oddsOpen} onOpenChange={setOddsOpen} />
    </LandscapeStage>
  );
}
