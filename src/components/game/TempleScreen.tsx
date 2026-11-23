import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import templeScene from "@/assets/temple/sacred-temple.png.asset.json";
import ascensionArt from "@/assets/temple/ascension.webp.asset.json";
import transcendenceArt from "@/assets/temple/transcendence.webp.asset.json";
import resonanceArt from "@/assets/temple/resonance.webp.asset.json";
import resetArt from "@/assets/temple/reset.webp.asset.json";
import inheritanceArt from "@/assets/temple/inheritance.webp.asset.json";
import { ALL_HEROES, heroById, power, type HeroDef } from "@/game/heroes";
import { emptyFormation, loadFormation, type Formation } from "@/game/heroes/formation";
import { actions, permanentHero, previewHeroStars, replaceGame, useGame, type GameState } from "@/game/core/store";
import { normalizeResonance, resonanceReferenceLevel, resonanceTeam } from "@/game/core/resonance";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { MAX_HERO_STARS, currentStars, starAscensionCost, starTier } from "@/game/core/stars";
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
import { HeroStars } from "./HeroStars";
import { ElementIcon } from "./ElementIcon";

type TempleTab = "ascension" | "transcendence" | "resonance" | "reset" | "inheritance";
const FEATURES: { id: TempleTab; label: string; art: string; title: string; description: string }[] = [
  { id: "ascension", label: "Ascensão", art: ascensionArt.url, title: "Ascensão de Estrelas", description: "Aumente as estrelas do herói usando os fragmentos e o ouro reais do Despertar. A raridade permanece inalterada." },
  { id: "transcendence", label: "Transcendência", art: transcendenceArt.url, title: "Transcendência", description: "Uma progressão além dos limites atuais. Nenhum bônus ou custo será aplicado antes de suas regras serem aprovadas." },
  { id: "resonance", label: "Ressonância", art: resonanceArt.url, title: "Ressonância de Nível", description: "Os heróis escolhidos usam temporariamente o maior nível permanente da equipe de referência, sem consumir recursos." },
  { id: "reset", label: "Redefinir", art: resetArt.url, title: "Redefinir Herói", description: "A devolução de recursos e os limites da redefinição ainda precisam ser definidos. Seu progresso permanece protegido." },
  { id: "inheritance", label: "Herança", art: inheritanceArt.url, title: "Herança de Heróis", description: "A transferência de progresso entre heróis exige regras de origem, destino e materiais antes de poder ser ativada." },
];

const MENU_ICONS: Record<TempleTab, string> = { ascension: menuAscension.url, transcendence: menuTranscendence.url, resonance: menuResonance.url, reset: menuReset.url, inheritance: menuInheritance.url };

export function TempleScreen() {
  const g = useGame();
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
  if (!hydrated) return <div className="reference-viewport" aria-label="Carregando Templo" />;

  const validIds = new Set(ALL_HEROES.map((hero) => hero.id));
  const saved = normalizeResonance(g.resonance, validIds);
  const currentTeam = resonanceTeam(g.heroLevels, formation, [...validIds]);
  const referenceTeam = saved.teamIds.length ? saved.teamIds : currentTeam;
  const referenceLevel = resonanceReferenceLevel({ heroIds: saved.heroIds, teamIds: referenceTeam }, g.heroLevels);
  const base = heroById(heroId) ?? ALL_HEROES[0]!;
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
  const index = ALL_HEROES.findIndex((hero) => hero.id === base.id);
  const previous = ALL_HEROES[(index - 1 + ALL_HEROES.length) % ALL_HEROES.length]!;
  const next = ALL_HEROES[(index + 1) % ALL_HEROES.length]!;
  const skill = base.skills[0];

  const commit = async (heroIds: string[]) => {
    if (pending) return false;
    setPending(true);
    setMessage("");
    const teamIds = heroIds.length ? (saved.teamIds.length ? saved.teamIds : currentTeam) : [];
    try {
      const initData = window.Telegram?.WebApp?.initData;
      if (initData) {
        const result = await cloudResonance({ data: { initData, heroIds, teamIds } });
        replaceGame(JSON.parse(result.data) as Partial<GameState>);
      } else {
        actions.setResonance(heroIds, teamIds);
      }
      setMessage(heroIds.length ? `Ressonância ativa em ${heroIds.length} ${heroIds.length === 1 ? "herói" : "heróis"} · nível ${referenceLevel}.` : "Ressonância removida. Níveis permanentes preservados.");
      return true;
    } catch {
      setMessage("Não foi possível salvar a Ressonância. Tente novamente sem fechar esta tela.");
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
        requestId.current ??= crypto.randomUUID();
        const result = await cloudAscend({ data: { initData, heroId: base.id, expectedStars: stars, requestId: requestId.current } });
        replaceGame(JSON.parse(result.data) as Partial<GameState>);
      } else if (!actions.ascendStars(base.id)) throw new Error("Ascension failed");
      requestId.current = null;
      setBurst((n) => n + 1);
      setMessage(`${base.name} alcançou ${nextStars} estrelas · ${starTier(nextStars).name}!`);
    } catch {
      setMessage("Não foi possível ascender agora. Tente novamente sem fechar esta tela.");
    } finally { setPending(false); }
  };
  return (
    <div className="reference-viewport">
      <img src={templeScene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
      <main className="reference-stage temple" aria-label="Templo Sagrado">
        <img src={templeScene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className="temple-light" aria-hidden />
        <header className="temple-top">
          <div className="temple-titlebar">
            <Link to="/" className="temple-back" aria-label="Voltar para Home"><span aria-hidden>➜</span></Link>
            <h1><img src={titleTempleIcon.url} alt="" aria-hidden />Templo</h1>
            <button type="button" className="temple-help" onClick={() => setGuide(true)} aria-label="Como funciona o Templo">?</button>
          </div>
          <div className="temple-resources">
            <span><GameArt name="gold" />{compact(g.gold)}<b>+</b></span>
            <span><GameArt name="diamond" />{compact(g.diamonds)}<b>+</b></span>
          </div>
          <Link to="/" className="temple-round temple-home" aria-label="Início"><GameArt name="home" /></Link>
        </header>

        <nav className="temple-menu" aria-label="Sistemas do Templo">
          {FEATURES.map((item) => (
            <button key={item.id} type="button" className={tab === item.id ? "is-active" : ""} aria-current={tab === item.id ? "page" : undefined} onClick={() => { setTab(item.id); setMessage(""); }}>
              <img src={MENU_ICONS[item.id]} alt="" aria-hidden /><span>{item.label}</span>
            </button>
          ))}
        </nav>

        <section className="temple-altar" aria-label={`Prévia de ${base.name}`}>
          <div className="temple-hero-name"><h2>{tab === "ascension" ? "Ascensão de Herói" : feature.label}</h2><span><ElementIcon element={base.element} />{base.name}</span></div>
          <div className="temple-rings" aria-hidden><i /><i /><i /></div>
          <button type="button" className="temple-arrow is-left" onClick={() => cycle(previous)} aria-label="Herói anterior">‹</button>
          <div className="temple-comparison">
            <TempleHeroCard hero={base} level={permanentLevel} stars={stars} rarity={rarity} label="ATUAL" />
            <img className="temple-chevrons-art" src={chevronArt.url} alt="" aria-hidden />
            <TempleHeroCard next hero={base} level={previewLevel} stars={tab === "ascension" ? nextStars : stars} rarity={rarity} label={tab === "resonance" ? "RESSONÂNCIA" : tab === "ascension" ? `${nextStars} ESTRELAS` : "PRÉVIA BLOQUEADA"} locked={tab !== "resonance" && tab !== "ascension"} />
          </div>
          <button type="button" className="temple-arrow is-right" onClick={() => cycle(next)} aria-label="Próximo herói">›</button>
          <button type="button" className="temple-select" onClick={openPicker}>{tab === "ascension" ? "Selecionar herói" : <>Selecionar heróis <span>{saved.heroIds.length}</span></>}</button>
        </section>

        <section className="temple-materials" aria-label="Materiais necessários">
          <h3>Materiais Necessários</h3>
          {tab === "ascension" ? (
            <div className="temple-material-row is-ascension">
              <div className="temple-mat-hero"><img src={templePortrait(base.id) ?? base.portraitAsset} alt="Fragmentos do herói" /><em>{RARITY[rarity].label}</em><strong className={cost && fragments >= cost.fragments ? "is-enough" : "is-missing"}>{compact(fragments)}/{cost ? compact(cost.fragments) : "—"}</strong><small>Fragmentos</small></div>
              <div><img src={goldIcon.url} alt="Ouro" /><strong className={cost && g.gold >= cost.gold ? "is-enough" : "is-missing"}>{cost ? compact(cost.gold) : "—"}</strong><small>Ouro</small></div>
              <div><img src={starIcon.url} alt="Estrelas" /><strong>{stars} → {maxStars ? "MAX" : nextStars}</strong><small>{starTier(stars).name}</small></div>
            </div>
          ) : tab === "resonance" ? (
            <div className="temple-material-row">
              <div><img src={goldIcon.url} alt="Ouro" /><strong>0</strong><small>Ouro</small></div>
              <div><GameArt name="diamond" /><strong>0</strong><small>Diamantes</small></div>
              <div className="temple-mat-hero"><img src={templePortrait(base.id) ?? base.portraitAsset} alt="Fragmentos do herói" /><em>{RARITY[rarity].label}</em><strong>0</strong><small>Fragmentos</small></div>
            </div>
          ) : (
            <div className="temple-no-materials"><GameArt name="lock" /><span>Nenhum material será consumido enquanto as regras deste sistema não forem definidas.</span></div>
          )}
        </section>

<button type="button" className="temple-action is-center" disabled={pending || (tab === "ascension" ? !enough : tab !== "resonance")} onClick={() => tab === "ascension" ? setConfirmAscend(true) : commit(active ? saved.heroIds.filter((id) => id !== base.id) : [...saved.heroIds, base.id])}>
            <img src={feature.art} alt="" aria-hidden />{pending ? "SALVANDO..." : tab === "ascension" ? maxStars ? "ESTRELAS MÁXIMAS" : enough ? "ASCENDER" : "MATERIAIS INSUFICIENTES" : tab !== "resonance" ? "REGRAS PENDENTES" : active ? "REMOVER RESSONÂNCIA" : "ATIVAR RESSONÂNCIA"}
          </button>
        <aside className="temple-panel">
          <div className="temple-panel-crest" aria-hidden><img src={feature.art} alt="" /></div>
          <h2>{feature.title}</h2>
          <p className="temple-description">{feature.description}</p>
          <h3>{tab === "resonance" ? "Prévia da Ressonância" : tab === "ascension" ? "Atributos da Ascensão" : "Sistema protegido"}</h3>
          <div className="temple-stats">
            <TempleStat art="swords" label="Poder" current={power(current)} next={shownPower} />
            <TempleStat art="amulet" label="HP" current={current.maxHp} next={tab === "resonance" ? preview.maxHp : tab === "ascension" && !maxStars ? nextStarHero.maxHp : null} />
            <TempleStat art="weapon" label="ATQ" current={current.attack} next={tab === "resonance" ? preview.attack : tab === "ascension" && !maxStars ? nextStarHero.attack : null} />
            <TempleStat art="armor" label="DEF" current={current.defense} next={tab === "resonance" ? preview.defense : tab === "ascension" && !maxStars ? nextStarHero.defense : null} />
          </div>
          <div className="temple-reference">
            {tab === "resonance" ? <><span>Equipe de referência</span><strong>Nível {referenceLevel}</strong><small>{referenceTeam.map((id) => heroById(id)?.name).filter(Boolean).join(" · ")}</small></> : tab === "ascension" ? <><span>Próxima evolução</span><strong>{maxStars ? "ESTRELAS MÁXIMAS" : `${stars}★ → ${nextStars}★`}</strong><small>{RARITY[rarity].label} permanece {RARITY[rarity].label} · nível e habilidades preservados</small></> : <><span>Progresso permanente</span><strong>Preservado</strong><small>Nenhuma alteração ou cobrança disponível nesta aba.</small></>}
          </div>
          {skill && <div className={`temple-skill${tab === "ascension" ? " is-bonus" : ""}`}><span className="temple-skill-art"><GameArt name="oracle" /></span><div><small>Habilidade preservada</small><strong>{skill.name}</strong><span>Nv.{g.skills[base.id]?.skill ?? 1}</span></div></div>}
          
          {message && <p className="temple-message" role="status">{message}</p>}
        </aside>

        {picker && <div className="temple-modal" role="dialog" aria-modal="true" aria-label={tab === "ascension" ? "Selecionar herói para Ascensão" : "Selecionar heróis para Ressonância"}>
          <section>
            <header><div><h2>{tab === "ascension" ? "Ascensão de Estrelas" : "Ressonância"}</h2><p>{tab === "ascension" ? "Escolha um herói para consultar sua próxima estrela." : <>Maior nível da equipe: <strong>{referenceLevel}</strong> · sem custo</>}</p></div><button type="button" onClick={() => setPicker(false)} aria-label="Fechar seleção">×</button></header>
            <div className="temple-filters"><label className="temple-search"><span>Buscar herói</span><input value={query} onChange={(event) => setQuery(event.target.value.slice(0, 60))} placeholder="Digite um nome" /></label><label>Raridade<select value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value)}><option value="all">Todas</option>{Object.keys(RARITY).map((r) => <option key={r} value={r}>{r}</option>)}</select></label><label>Elemento<select value={elementFilter} onChange={(e) => setElementFilter(e.target.value)}><option value="all">Todos</option>{["fire","ice","nature","lightning","dark","light"].map((e) => <option key={e} value={e}>{e}</option>)}</select></label></div>
            <div className="temple-roster">
              {ALL_HEROES.filter((hero) => hero.name.toLowerCase().includes(query.trim().toLowerCase()) && (rarityFilter === "all" || currentRarity(hero.rarity, g.ascend[hero.id] ?? 0) === rarityFilter) && (elementFilter === "all" || hero.element === elementFilter)).map((hero) => {
                const chosen = draft.includes(hero.id);
                const heroStars = currentStars(hero.stars, g.starAscend[hero.id]);
                const heroCost = starAscensionCost(heroStars);
                const eligible = !!heroCost && (g.shards[hero.id] ?? 0) >= heroCost.fragments && g.gold >= heroCost.gold;
                return <button key={hero.id} type="button" aria-pressed={chosen} className={chosen ? "is-chosen" : ""} onClick={() => { setHeroId(hero.id); setMessage(""); setDraft((ids) => tab === "ascension" ? [hero.id] : chosen ? ids.filter((id) => id !== hero.id) : [...ids, hero.id]); }}>
                  <img src={templePortrait(hero.id) ?? hero.portraitAsset} alt={hero.name} /><strong>{hero.name}</strong><small>{RARITY[currentRarity(hero.rarity, g.ascend[hero.id] ?? 0)].label} · Nv.{g.heroLevels[hero.id] ?? 1} · {heroStars}★</small><span className={tab === "ascension" ? eligible ? "is-enough" : "is-missing" : ""}>{tab === "ascension" ? heroStars >= MAX_HERO_STARS ? "ESTRELAS MÁXIMAS" : eligible ? "PODE ASCENDER" : "MATERIAIS INSUFICIENTES" : chosen ? "SELECIONADO" : "TOQUE PARA ESCOLHER"}</span>
                </button>;
              })}
            </div>
            <footer><span>{draft.length} {draft.length === 1 ? "herói escolhido" : "heróis escolhidos"}</span><button type="button" disabled={pending || (tab === "ascension" && draft.length !== 1)} onClick={async () => { if (tab === "ascension") { if (draft[0]) setHeroId(draft[0]); setPicker(false); } else if (await commit(draft)) setPicker(false); }}>{pending ? "SALVANDO..." : tab === "ascension" ? "SELECIONAR HERÓI" : "CONFIRMAR RESSONÂNCIA"}</button></footer>
          </section>
        </div>}

        {guide && <div className="temple-modal" role="dialog" aria-modal="true" aria-label="Regras do Templo" onClick={() => setGuide(false)}>
          <section className="temple-guide" onClick={(event) => event.stopPropagation()}><h2>Como funciona</h2><img src={tab === "ascension" ? ascensionArt.url : resonanceArt.url} alt="" />{tab === "ascension" ? <><p>A Ascensão usa o mesmo progresso do Despertar: cada evolução aumenta uma estrela, consome os fragmentos e o ouro exibidos e recalcula os atributos reais.</p><p>A raridade, o nível, as habilidades e os equipamentos não são alterados. O limite atual é de 10 estrelas.</p></> : <><p>A Ressonância usa o maior nível permanente da equipe exibida na prévia. Ela pode ser ativada e removida livremente, sem gastar ouro, diamantes ou fragmentos.</p><p>O nível original de cada herói continua salvo. Equipamentos, estrelas, raridade e habilidades não são duplicados.</p></>}<button type="button" onClick={() => setGuide(false)}>ENTENDI</button></section>
        </div>}

        {confirmAscend && cost && <div className="temple-modal" role="dialog" aria-modal="true" aria-label="Confirmar Ascensão" onClick={() => !pending && setConfirmAscend(false)}><section className="temple-guide" onClick={(e) => e.stopPropagation()}><h2>Confirmar Ascensão</h2><img src={base.portraitAsset} alt={base.name} /><p>{base.name}: {stars}★ → {nextStars}★</p><p>Consumir {compact(cost.fragments)} fragmentos e {compact(cost.gold)} de ouro. A raridade {RARITY[rarity].label} será preservada.</p><div className="temple-confirm-actions"><button type="button" disabled={pending} onClick={() => setConfirmAscend(false)}>CANCELAR</button><button type="button" disabled={pending || !enough} onClick={() => void ascend()}>{pending ? "ASCENDENDO…" : "CONFIRMAR"}</button></div></section></div>}
        {burst > 0 && <div key={burst} className="temple-ascension-success" role="status"><div><span>{"★".repeat(Math.min(stars, 5))}{stars > 5 ? ` +${stars - 5}` : ""}</span><strong>ASCENSÃO CONCLUÍDA</strong><p>{base.name} · {stars} estrelas · {starTier(stars).name}</p><button type="button" onClick={() => setBurst(0)}>PULAR ANIMAÇÃO</button></div></div>}
      </main>
    </div>
  );
}

function TempleHeroCard({ hero, level, stars, rarity, label, locked = false, next = false }: { next?: boolean; hero: HeroDef; level: number; stars: number; rarity: ReturnType<typeof currentRarity>; label: string; locked?: boolean }) {
  const art = templePortrait(hero.id);
  return <div className={`temple-hero-card temple-hero-card-v2 ${locked ? "is-locked" : ""} ${next ? "is-next" : ""}`} title={label} style={{ "--temple-rarity": RARITY[rarity].color } as CSSProperties}>
    <div className={`temple-card-v2 ${art ? "has-art" : ""}`}>
      <img src={art ?? hero.portraitAsset} alt={hero.name} />
      <strong>{RARITY[rarity].label}</strong>
      <HeroStars baseStars={stars} />
      <b>Lv.{level}</b>
    </div>
    <span className="temple-card-label is-bottom">★ {stars} Estrelas</span>
  </div>;
}

const full = (n: number) => Math.round(n).toLocaleString("pt-BR");

function TempleStat({ art, label, current, next }: { art: "swords" | "amulet" | "weapon" | "armor" | "boots"; label: string; current: number; next: number | null }) {
  const increased = next !== null && next > current;
  return <div><span><GameArt name={art} />{label}</span><strong>{full(current)}</strong><i>»</i><b className={increased ? "is-up" : ""}>{next === null ? "—" : full(next)}</b></div>;
}
