import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { useGraphics } from "@/lib/graphics";
import { sceneUrl } from "@/lib/responsiveAssets";
import ascensionArt from "@/assets/temple/ascension.webp.asset.json";
import transcendenceArt from "@/assets/temple/transcendence.webp.asset.json";
import resonanceArt from "@/assets/temple/resonance.webp.asset.json";
import resetArt from "@/assets/temple/reset.webp.asset.json";
import inheritanceArt from "@/assets/temple/inheritance.webp.asset.json";
import { ALL_HEROES, heroById, power, type HeroDef } from "@/game/heroes";
import { emptyFormation, loadFormation, type Formation } from "@/game/heroes/formation";
import { actions, flushCloudEconomy, permanentHero, previewHeroStars, replaceGame, useGame, type GameState } from "@/game/core/store";
import { normalizeResonance, resonanceReferenceLevel, resonanceTeam } from "@/game/core/resonance";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { MAX_HERO_STARS, currentStars, starAscensionCost } from "@/game/core/stars";
import { setTempleResonance } from "@/lib/temple.functions";
import { ascendHeroStarsCloud } from "@/lib/ascension.functions";
import { compact } from "@/lib/format";
import { useHydrated } from "@/lib/useHydrated";
import { GameArt } from "./GameArt";
import { templePortrait } from "@/game/heroes/templePortraits";
import goldIcon from "@/assets/temple/ui/icon_gold.webp.asset.json";
import starIcon from "@/assets/temple/ui/icon_star.webp.asset.json";
import chevronArt from "@/assets/temple/ui/chevrons.webp.asset.json";
import titleTempleIcon from "@/assets/temple/ui/title_temple.webp.asset.json";
import menuAscension from "@/assets/temple/ui/menu_ascension.webp.asset.json";
import menuTranscendence from "@/assets/temple/ui/menu_transcendence.webp.asset.json";
import menuResonance from "@/assets/temple/ui/menu_resonance.webp.asset.json";
import menuReset from "@/assets/temple/ui/menu_reset.webp.asset.json";
import menuInheritance from "@/assets/temple/ui/menu_inheritance.webp.asset.json";
import menuMining from "@/assets/temple/ui/menu_mining.webp.asset.json";
import miningAltarArt from "@/assets/temple/mining-altar.webp.asset.json";
import { HeroStars } from "./HeroStars";
import { ElementIcon } from "./ElementIcon";
import { ownedHeroes } from "@/game/core/heroOwnership";
import { TempleMiningSection } from "./TempleMiningSection";

type TempleTab = "ascension" | "mining" | "transcendence" | "resonance" | "reset" | "inheritance";
const FEATURES: { id: TempleTab; label: string; art: string; title: string; description: string }[] = [
  { id: "ascension", label: "temple.ascension.label", art: ascensionArt.url, title: "temple.ascension.title", description: "temple.ascension.desc" },
  { id: "mining", label: "mining.tab", art: miningAltarArt.url, title: "mining.title", description: "mining.subtitle" },
  { id: "transcendence", label: "temple.transcendence.label", art: transcendenceArt.url, title: "temple.transcendence.title", description: "temple.transcendence.desc" },
  { id: "resonance", label: "temple.resonance.label", art: resonanceArt.url, title: "temple.resonance.title", description: "temple.resonance.desc" },
  { id: "reset", label: "temple.reset.label", art: resetArt.url, title: "temple.reset.title", description: "temple.reset.desc" },
  { id: "inheritance", label: "temple.inheritance.label", art: inheritanceArt.url, title: "temple.inheritance.title", description: "temple.inheritance.desc" },
];

const MENU_ICONS: Record<TempleTab, string> = { ascension: menuAscension.url, mining: menuMining.url, transcendence: menuTranscendence.url, resonance: menuResonance.url, reset: menuReset.url, inheritance: menuInheritance.url };

export function TempleScreen() {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const { t } = useI18n();
  const { caps } = useGraphics();
  const templeBgUrl = sceneUrl("sacred-temple", caps);
  const tier = (n: number) => t(`stars.tier.${n}`);
  const search = useSearch({ from: "/temple" });
  const cloudResonance = useServerFn(setTempleResonance);
  const cloudAscend = useServerFn(ascendHeroStarsCloud);
  const [tab, setTab] = useState<TempleTab>(search.tab ?? "ascension");
  const [heroId, setHeroId] = useState(heroById(search.hero ?? "")?.id ?? ALL_HEROES[0]!.id);
  const [formation, setFormation] = useState<Formation>(emptyFormation());
  const [picker, setPicker] = useState(false);
  const [guide, setGuide] = useState(false);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [rarityFilter, setRarityFilter] = useState("all");
  const [elementFilter, setElementFilter] = useState("all");
  const [confirmAscend, setConfirmAscend] = useState(false);
  const [burst, setBurst] = useState(0);
  const requestId = useRef<string | null>(null);
  const hydrated = useHydrated();

  useEffect(() => setFormation(loadFormation()), []);
  if (!hydrated) return <div className="reference-viewport" aria-label={uiT("ui.loading_temple")} />;

  const roster = ownedHeroes(g);
  if (!roster.length && tab !== "mining") return <div className="reference-viewport"><main className="reference-stage temple" aria-label={t("temple.sacred")}><img src={templeBgUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" /><header className="temple-top"><div className="temple-titlebar"><Link to="/" className="temple-back" aria-label={t("common.back_home")}><GameArt name="back" /></Link><h1><img src={titleTempleIcon.url} alt="" aria-hidden />{t("temple.title")}</h1></div></header><nav className="temple-menu" aria-label={t("temple.systems")}>{FEATURES.map((item) => <button key={item.id} type="button" className={tab === item.id ? "is-active" : ""} onClick={() => setTab(item.id)}><img src={MENU_ICONS[item.id]} alt="" aria-hidden /><span>{t(item.label)}</span></button>)}</nav><section className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4"><p className="temple-message">{t("heroes.empty")}</p><Link to="/summon" className="integrated-art-button">{t("summon.title")}</Link></section></main></div>;

  const validIds = new Set(roster.map((hero) => hero.id));
  const saved = normalizeResonance(g.resonance, validIds);
  const currentTeam = resonanceTeam(g.heroLevels, formation, [...validIds]);
  const referenceTeam = saved.teamIds.length ? saved.teamIds : currentTeam;
  const referenceLevel = resonanceReferenceLevel({ heroIds: saved.heroIds, teamIds: referenceTeam }, g.heroLevels);
  const base = roster.find((hero) => hero.id === heroId) ?? roster[0] ?? ALL_HEROES[0]!;
  const feature = FEATURES.find((item) => item.id === tab)!;
  const permanentLevel = Math.max(1, g.heroLevels[base.id] ?? 1);
  const previewLevel = tab === "resonance" ? Math.max(permanentLevel, referenceLevel) : permanentLevel;
  const current = permanentHero(base, permanentLevel);
  const preview = permanentHero(base, previewLevel);
  const active = saved.heroIds.includes(base.id);
  const stars = currentStars(base.stars, g.starAscend[base.id]);
  const nextStars = Math.min(MAX_HERO_STARS, stars + 1);
  const maxStars = stars >= MAX_HERO_STARS;
  const nextStarHero = previewHeroStars(base, nextStars, permanentLevel);
  const cost = tab === "ascension" ? starAscensionCost(stars) : null;
  const fragments = g.shards[base.id] ?? 0;
  const enough = !!cost && fragments >= cost.fragments && g.gold >= cost.gold;
  const rarity = currentRarity(base.rarity, g.ascend[base.id] ?? 0);
  const index = roster.findIndex((hero) => hero.id === base.id);
  const previous = roster[(index - 1 + roster.length) % roster.length] ?? base;
  const next = roster[(index + 1) % roster.length] ?? base;
  const skill = base.skills[0];

  const commit = async (heroIds: string[]) => {
    if (pending) return false;
    setPending(true);
    setMessage("");
    const teamIds = heroIds.length ? (saved.teamIds.length ? saved.teamIds : currentTeam) : [];
    try {
      const initData = window.Telegram?.WebApp?.initData;
      if (initData) {
        await flushCloudEconomy();
        const result = await cloudResonance({ data: { initData, heroIds, teamIds } });
        replaceGame(JSON.parse(result.data) as Partial<GameState>);
      } else {
        actions.setResonance(heroIds, teamIds);
      }
      setMessage(heroIds.length ? t(heroIds.length === 1 ? "temple.res_on_one" : "temple.res_on_many", { n: heroIds.length, lv: referenceLevel }) : t("temple.res_off"));
      return true;
    } catch {
      setMessage(t("temple.res_failed"));
      return false;
    } finally {
      setPending(false);
    }
  };

  const openPicker = () => {
    setDraft(tab === "ascension" ? [heroId] : saved.heroIds);
    setQuery(""); setRarityFilter("all"); setElementFilter("all");
    setPicker(true);
  };

  const cycle = (hero: HeroDef) => {
    setHeroId(hero.id);
    setMessage("");
  };

  const shownPower = tab === "resonance" ? power(preview) : tab === "ascension" && !maxStars ? power(nextStarHero) : null;

  const ascend = async () => {
    if (pending || !enough || !cost) return;
    setPending(true); setConfirmAscend(false); setMessage("");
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
      setMessage(t("temple.asc_done", { name: base.name, n: nextStars, tier: tier(nextStars) }));
    } catch {
      setMessage(t("temple.asc_failed"));
    } finally { setPending(false); }
  };
  return (
    <div className="reference-viewport">
      {caps.animatedBackgrounds && <img src={templeBgUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />}
      <main className="reference-stage temple" aria-label={t("temple.sacred")}>
        <img src={templeBgUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className="temple-light" aria-hidden />
        <header className="temple-top">
          <div className="temple-titlebar">
            <Link to="/" className="temple-back" aria-label={t("common.back_home")}><span aria-hidden>➜</span></Link>
            <h1><img src={titleTempleIcon.url} alt="" aria-hidden />{t("temple.title")}</h1>
            <button type="button" className="temple-help" onClick={() => setGuide(true)} aria-label={t("temple.how")}>?</button>
          </div>
          <div className="temple-resources">
            <span><GameArt name="gold" />{compact(g.gold)}<b>+</b></span>
            <span><GameArt name="diamond" />{compact(g.diamonds)}<b>+</b></span>
          </div>
          <Link to="/" className="temple-round temple-home" aria-label={t("nav.home")}><GameArt name="home" /></Link>
        </header>

        <nav className="temple-menu" aria-label={t("temple.systems")}>
          {FEATURES.map((item) => (
            <button key={item.id} type="button" className={tab === item.id ? "is-active" : ""} aria-current={tab === item.id ? "page" : undefined} onClick={() => { setTab(item.id); setMessage(""); }}>
              <img src={MENU_ICONS[item.id]} alt="" aria-hidden /><span>{t(item.label)}</span>
            </button>
          ))}
        </nav>

        {tab === "mining" ? (
          <TempleMiningSection />
        ) : <>
        <section className="temple-altar" aria-label={t("temple.preview_of", { name: base.name })}>
          <div className="temple-hero-name"><h2>{tab === "ascension" ? t("temple.hero_ascension") : t(feature.label)}</h2><span><ElementIcon element={base.element} />{base.name}</span></div>
          <button type="button" className="temple-arrow is-left" onClick={() => cycle(previous)} aria-label={t("temple.prev")}>‹</button>
          <div className="temple-comparison">
            <TempleHeroCard hero={base} level={permanentLevel} stars={stars} rarity={rarity} label={t("temple.current")} />
            <img className="temple-chevrons-art" src={chevronArt.url} alt="" aria-hidden />
            <TempleHeroCard next hero={base} level={previewLevel} stars={tab === "ascension" ? nextStars : stars} rarity={rarity} label={tab === "resonance" ? t("temple.resonance_up") : tab === "ascension" ? t("temple.n_stars_up", { n: nextStars }) : t("temple.preview_locked")} locked={tab !== "resonance" && tab !== "ascension"} />
          </div>
          <button type="button" className="temple-arrow is-right" onClick={() => cycle(next)} aria-label={t("temple.next")}>›</button>
          <button type="button" className="temple-select" onClick={openPicker}>{tab === "ascension" ? t("temple.select_hero") : <>{t("temple.select_heroes")} <span>{saved.heroIds.length}</span></>}</button>
        </section>

        <section className="temple-materials" aria-label={t("temple.materials")}>
          <h3>{t("temple.materials")}</h3>
          {tab === "ascension" ? (
            <div className="temple-material-row is-ascension">
              <div className="temple-mat-hero"><img src={templePortrait(base.id) ?? base.portraitAsset} alt={t("temple.hero_frags")} /><em>{RARITY[rarity].label}</em><strong className={cost && fragments >= cost.fragments ? "is-enough" : "is-missing"}>{compact(fragments)}/{cost ? compact(cost.fragments) : "—"}</strong><small>{t("temple.fragments")}</small></div>
              <div><img src={goldIcon.url} alt={t("temple.gold")} /><strong className={cost && g.gold >= cost.gold ? "is-enough" : "is-missing"}>{cost ? compact(cost.gold) : "—"}</strong><small>{t("temple.gold")}</small></div>
              <div><img src={starIcon.url} alt={t("heroes.sort_stars")} /><strong>{stars} → {maxStars ? uiT("hd.max") : nextStars}</strong><small>{tier(stars)}</small></div>
            </div>
          ) : tab === "resonance" ? (
            <div className="temple-material-row">
              <div><img src={goldIcon.url} alt={t("temple.gold")} /><strong>0</strong><small>{t("temple.gold")}</small></div>
              <div><GameArt name="diamond" /><strong>0</strong><small>{t("temple.diamonds")}</small></div>
              <div className="temple-mat-hero"><img src={templePortrait(base.id) ?? base.portraitAsset} alt={t("temple.hero_frags")} /><em>{RARITY[rarity].label}</em><strong>0</strong><small>{t("temple.fragments")}</small></div>
            </div>
          ) : (
            <div className="temple-no-materials"><GameArt name="lock" /><span>{t("temple.no_materials")}</span></div>
          )}
        </section>

<button type="button" className="temple-action is-center" disabled={pending || (tab === "ascension" ? !enough : tab !== "resonance")} onClick={() => tab === "ascension" ? setConfirmAscend(true) : commit(active ? saved.heroIds.filter((id) => id !== base.id) : [...saved.heroIds, base.id])}>
            <img src={feature.art} alt="" aria-hidden />{pending ? t("temple.saving_up") : tab === "ascension" ? maxStars ? t("temple.max_stars") : enough ? t("temple.ascend") : t("temple.not_enough") : tab !== "resonance" ? t("temple.rules_pending") : active ? t("temple.res_remove") : t("temple.res_activate")}
          </button>
        <aside className="temple-panel">
          <div className="temple-panel-crest" aria-hidden><img src={feature.art} alt="" /></div>
          <h2>{t(feature.title)}</h2>
          <p className="temple-description">{t(feature.description)}</p>
          <h3>{tab === "resonance" ? t("temple.res_preview") : tab === "ascension" ? t("temple.asc_stats") : t("temple.protected")}</h3>
          <div className="temple-stats">
            <TempleStat art="swords" label={t("heroes.sort_power")} current={power(current)} next={shownPower} />
            <TempleStat art="amulet" label="HP" current={current.maxHp} next={tab === "resonance" ? preview.maxHp : tab === "ascension" && !maxStars ? nextStarHero.maxHp : null} />
            <TempleStat art="weapon" label={t("temple.atk")} current={current.attack} next={tab === "resonance" ? preview.attack : tab === "ascension" && !maxStars ? nextStarHero.attack : null} />
            <TempleStat art="armor" label="DEF" current={current.defense} next={tab === "resonance" ? preview.defense : tab === "ascension" && !maxStars ? nextStarHero.defense : null} />
          </div>
          <div className="temple-reference">
            {tab === "resonance" ? <><span>{t("temple.ref_team")}</span><strong>{t("temple.level", { n: referenceLevel })}</strong><small>{referenceTeam.map((id) => heroById(id)?.name).filter(Boolean).join(" · ")}</small></> : tab === "ascension" ? <><span>{t("temple.next_evo")}</span><strong>{maxStars ? t("temple.max_stars") : `${stars}★ → ${nextStars}★`}</strong><small>{t("temple.rarity_kept", { r: RARITY[rarity].label })}</small></> : <><span>{t("temple.perm_progress")}</span><strong>{t("temple.preserved")}</strong><small>{t("temple.no_change")}</small></>}
          </div>
          {skill && <div className={`temple-skill${tab === "ascension" ? " is-bonus" : ""}`}><span className="temple-skill-art"><GameArt name="oracle" /></span><div><small>{t("temple.bonus")}</small><strong>{skill.name}</strong><span>{t("temple.lv")}{g.skills[base.id]?.skill ?? 1}</span></div></div>}
          
          {message && <p className="temple-message" role="status">{message}</p>}
        </aside>
        </>}

        {picker && <div className="temple-modal" role="dialog" aria-modal="true" aria-label={tab === "ascension" ? t("temple.pick_asc") : t("temple.pick_res")}>
          <section>
            <header><div><h2>{tab === "ascension" ? t("temple.ascension.title") : t("temple.resonance.label")}</h2><p>{tab === "ascension" ? t("temple.pick_asc_d") : <>{t("temple.max_team_level")} <strong>{referenceLevel}</strong> · {t("temple.no_cost")}</>}</p></div><button type="button" onClick={() => setPicker(false)} aria-label={t("temple.close_pick")}>×</button></header>
            <div className="temple-filters"><label className="temple-search"><span>{t("temple.search")}</span><input value={query} onChange={(event) => setQuery(event.target.value.slice(0, 60))} placeholder={t("temple.type_name")} /></label><label>{t("heroes.sort_rarity")}<select value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value)}><option value="all">{t("temple.all_f")}</option>{Object.keys(RARITY).map((r) => <option key={r} value={r}>{r}</option>)}</select></label><label>{t("heroes.sort_element")}<select value={elementFilter} onChange={(e) => setElementFilter(e.target.value)}><option value="all">{t("heroes.all")}</option>{["fire","ice","nature","lightning","dark","light"].map((e) => <option key={e} value={e}>{t(`element.${e}`)}</option>)}</select></label></div>
            <div className="temple-roster">
              {roster.filter((hero) => hero.name.toLowerCase().includes(query.trim().toLowerCase()) && (rarityFilter === "all" || currentRarity(hero.rarity, g.ascend[hero.id] ?? 0) === rarityFilter) && (elementFilter === "all" || hero.element === elementFilter)).map((hero) => {
                const chosen = draft.includes(hero.id);
                const heroStars = currentStars(hero.stars, g.starAscend[hero.id]);
                const heroCost = starAscensionCost(heroStars);
                const eligible = !!heroCost && (g.shards[hero.id] ?? 0) >= heroCost.fragments && g.gold >= heroCost.gold;
                return <button key={hero.id} type="button" aria-pressed={chosen} className={chosen ? "is-chosen" : ""} onClick={() => { setHeroId(hero.id); setMessage(""); setDraft((ids) => tab === "ascension" ? [hero.id] : chosen ? ids.filter((id) => id !== hero.id) : [...ids, hero.id]); }}>
                  <img src={templePortrait(hero.id) ?? hero.portraitAsset} alt={hero.name} /><strong>{hero.name}</strong><small>{RARITY[currentRarity(hero.rarity, g.ascend[hero.id] ?? 0)].label} · {t("temple.lv")}{g.heroLevels[hero.id] ?? 1} · {heroStars}★</small><span className={tab === "ascension" ? eligible ? "is-enough" : "is-missing" : ""}>{tab === "ascension" ? heroStars >= MAX_HERO_STARS ? t("temple.max_stars") : eligible ? t("temple.can_ascend") : t("temple.not_enough") : chosen ? t("temple.selected") : t("temple.tap_choose")}</span>
                </button>;
              })}
            </div>
            <footer><span>{t(draft.length === 1 ? "temple.chosen_one" : "temple.chosen_many", { n: draft.length })}</span><button type="button" disabled={pending || (tab === "ascension" && draft.length !== 1)} onClick={async () => { if (tab === "ascension") { if (draft[0]) setHeroId(draft[0]); setPicker(false); } else if (await commit(draft)) setPicker(false); }}>{pending ? t("temple.saving_up") : tab === "ascension" ? t("temple.select_hero_up") : t("temple.confirm_res")}</button></footer>
          </section>
        </div>}

        {guide && <div className="temple-modal" role="dialog" aria-modal="true" aria-label={t("temple.rules")} onClick={() => setGuide(false)}>
          <section className="temple-guide" onClick={(event) => event.stopPropagation()}><h2>{t("market.how_title")}</h2><img src={tab === "ascension" ? ascensionArt.url : resonanceArt.url} alt="" />{tab === "ascension" ? <><p>{t("temple.guide_a1")}</p><p>{t("temple.guide_a2")}</p></> : <><p>{t("temple.guide_r1")}</p><p>{t("temple.guide_r2")}</p></>}<button type="button" onClick={() => setGuide(false)}>{t("market.got_it")}</button></section>
        </div>}

        {confirmAscend && cost && <div className="temple-modal" role="dialog" aria-modal="true" aria-label={t("temple.confirm_asc")} onClick={() => !pending && setConfirmAscend(false)}><section className="temple-guide" onClick={(e) => e.stopPropagation()}><h2>{t("temple.confirm_asc")}</h2><img src={base.portraitAsset} alt={base.name} /><p>{base.name}: {stars}★ → {nextStars}★</p><p>{t("temple.confirm_cost", { f: compact(cost.fragments), g: compact(cost.gold), r: RARITY[rarity].label })}</p><div className="temple-confirm-actions"><button type="button" disabled={pending} onClick={() => setConfirmAscend(false)}>{t("temple.cancel")}</button><button type="button" disabled={pending || !enough} onClick={() => void ascend()}>{pending ? t("temple.ascending") : t("temple.confirm")}</button></div></section></div>}
        {burst > 0 && <div key={burst} className="temple-ascension-success" role="status"><div><span>{"★".repeat(Math.min(stars, 5))}{stars > 5 ? ` +${stars - 5}` : ""}</span><strong>{t("temple.asc_complete")}</strong><p>{t("temple.asc_summary", { name: base.name, n: stars, tier: tier(stars) })}</p><button type="button" onClick={() => setBurst(0)}>{t("temple.skip_anim")}</button></div></div>}
      </main>
    </div>
  );
}

function TempleHeroCard({ hero, level, stars, rarity, label, locked = false, next = false }: { next?: boolean; hero: HeroDef; level: number; stars: number; rarity: ReturnType<typeof currentRarity>; label: string; locked?: boolean }) {
  const {t:uiT}=useInterfaceLanguage();
  const art = templePortrait(hero.id);
  const { t } = useI18n();
  return <div className={`temple-hero-card temple-hero-card-v2 ${locked ? "is-locked" : ""} ${next ? "is-next" : ""}`} title={label} style={{ "--temple-rarity": RARITY[rarity].color } as CSSProperties}>
    <div className={`temple-card-v2 ${art ? "has-art" : ""}`}>
      <img src={art ?? hero.portraitAsset} alt={hero.name} />
      <strong>{RARITY[rarity].label}</strong>
      <HeroStars baseStars={stars} />
      <b>{uiT("temple.lv")}{level}</b>
    </div>
    <span className="temple-card-label is-bottom">★ {t("temple.n_stars", { n: stars })}</span>
  </div>;
}

const full = (n: number) => Math.round(n).toLocaleString(typeof document === "undefined" ? "pt-BR" : document.documentElement.lang || "pt-BR");

function TempleStat({ art, label, current, next }: { art: "swords" | "amulet" | "weapon" | "armor" | "boots"; label: string; current: number; next: number | null }) {
  const increased = next !== null && next > current;
  return <div><span><GameArt name={art} />{label}</span><strong>{full(current)}</strong><i>»</i><b className={increased ? "is-up" : ""}>{next === null ? "—" : full(next)}</b></div>;
}
