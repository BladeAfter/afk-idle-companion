import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import templeScene from "@/assets/temple/sacred-temple.png.asset.json";
import ascensionArt from "@/assets/temple/ascension.webp.asset.json";
import transcendenceArt from "@/assets/temple/transcendence.webp.asset.json";
import resonanceArt from "@/assets/temple/resonance.webp.asset.json";
import resetArt from "@/assets/temple/reset.webp.asset.json";
import inheritanceArt from "@/assets/temple/inheritance.webp.asset.json";
import { ALL_HEROES, heroById, power, type HeroDef } from "@/game/heroes";
import { emptyFormation, loadFormation, type Formation } from "@/game/heroes/formation";
import { actions, permanentHero, replaceGame, useGame, type GameState } from "@/game/core/store";
import { normalizeResonance, resonanceReferenceLevel, resonanceTeam } from "@/game/core/resonance";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { currentStars } from "@/game/core/stars";
import { setTempleResonance } from "@/lib/temple.functions";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { HeroStars } from "./HeroStars";
import { ElementIcon } from "./ElementIcon";

type TempleTab = "ascension" | "transcendence" | "resonance" | "reset" | "inheritance";
const FEATURES: { id: TempleTab; label: string; art: string; title: string; description: string }[] = [
  { id: "ascension", label: "Ascensão", art: ascensionArt.url, title: "Ascensão de Herói", description: "Uma evolução avançada de raridade, separada do Despertar de estrelas. Os requisitos desta camada ainda precisam ser definidos." },
  { id: "transcendence", label: "Transcendência", art: transcendenceArt.url, title: "Transcendência", description: "Uma progressão além dos limites atuais. Nenhum bônus ou custo será aplicado antes de suas regras serem aprovadas." },
  { id: "resonance", label: "Ressonância", art: resonanceArt.url, title: "Ressonância de Nível", description: "Os heróis escolhidos usam temporariamente o maior nível permanente da equipe de referência, sem consumir recursos." },
  { id: "reset", label: "Redefinir", art: resetArt.url, title: "Redefinir Herói", description: "A devolução de recursos e os limites da redefinição ainda precisam ser definidos. Seu progresso permanece protegido." },
  { id: "inheritance", label: "Herança", art: inheritanceArt.url, title: "Herança de Heróis", description: "A transferência de progresso entre heróis exige regras de origem, destino e materiais antes de poder ser ativada." },
];

export function TempleScreen() {
  const g = useGame();
  const cloudResonance = useServerFn(setTempleResonance);
  const [tab, setTab] = useState<TempleTab>("resonance");
  const [heroId, setHeroId] = useState(ALL_HEROES[0]!.id);
  const [formation, setFormation] = useState<Formation>(emptyFormation());
  const [picker, setPicker] = useState(false);
  const [guide, setGuide] = useState(false);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => setFormation(loadFormation()), []);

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
    setDraft(saved.heroIds);
    setQuery("");
    setPicker(true);
  };

  const cycle = (hero: HeroDef) => {
    setHeroId(hero.id);
    setMessage("");
  };

  const shownPower = tab === "resonance" ? power(preview) : null;
  return (
    <div className="reference-viewport">
      <img src={templeScene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
      <main className="reference-stage temple" aria-label="Templo Sagrado">
        <img src={templeScene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className="temple-light" aria-hidden />
        <header className="temple-top">
          <Link to="/" className="temple-round" aria-label="Voltar para Home">‹</Link>
          <h1><GameArt name="oracle" />Templo</h1>
          <button type="button" className="temple-help" onClick={() => setGuide(true)} aria-label="Como funciona o Templo">?</button>
          <div className="temple-resources">
            <span><GameArt name="gold" />{compact(g.gold)}<b>+</b></span>
            <span><GameArt name="diamond" />{compact(g.diamonds)}<b>+</b></span>
          </div>
          <Link to="/" className="temple-round temple-home" aria-label="Início"><GameArt name="home" /></Link>
        </header>

        <nav className="temple-menu" aria-label="Sistemas do Templo">
          {FEATURES.map((item) => (
            <button key={item.id} type="button" className={tab === item.id ? "is-active" : ""} aria-current={tab === item.id ? "page" : undefined} onClick={() => { setTab(item.id); setMessage(""); }}>
              <img src={item.art} alt="" aria-hidden /><span>{item.label}</span>
            </button>
          ))}
        </nav>

        <section className="temple-altar" aria-label={`Prévia de ${base.name}`}>
          <div className="temple-hero-name"><ElementIcon element={base.element} /><h2>{base.name}</h2><span>{base.class}</span></div>
          <div className="temple-rings" aria-hidden><i /><i /><i /></div>
          <button type="button" className="temple-arrow is-left" onClick={() => cycle(previous)} aria-label="Herói anterior">‹</button>
          <div className="temple-comparison">
            <TempleHeroCard hero={base} level={permanentLevel} stars={stars} rarity={rarity} label="ATUAL" />
            <div className="temple-chevrons" aria-hidden>»</div>
            <TempleHeroCard hero={base} level={previewLevel} stars={stars} rarity={rarity} label={tab === "resonance" ? "RESSONÂNCIA" : "PRÉVIA BLOQUEADA"} locked={tab !== "resonance"} />
          </div>
          <button type="button" className="temple-arrow is-right" onClick={() => cycle(next)} aria-label="Próximo herói">›</button>
          <button type="button" className="temple-select" onClick={openPicker}>Selecionar heróis <span>{saved.heroIds.length}</span></button>
        </section>

        <section className="temple-materials" aria-label="Materiais necessários">
          <h3>Materiais Necessários</h3>
          {tab === "resonance" ? (
            <div className="temple-material-row">
              <div><GameArt name="gold" /><strong>0</strong><small>Ouro</small></div>
              <div><GameArt name="diamond" /><strong>0</strong><small>Diamantes</small></div>
              <div><img src={base.portraitAsset} alt="Fragmentos do herói" /><strong>0</strong><small>Fragmentos</small></div>
            </div>
          ) : (
            <div className="temple-no-materials"><GameArt name="lock" /><span>Nenhum material será consumido enquanto as regras deste sistema não forem definidas.</span></div>
          )}
        </section>

        <aside className="temple-panel">
          <div className="temple-panel-crest" aria-hidden><img src={feature.art} alt="" /></div>
          <h2>{feature.title}</h2>
          <p className="temple-description">{feature.description}</p>
          <h3>{tab === "resonance" ? "Prévia da Ressonância" : "Sistema protegido"}</h3>
          <div className="temple-stats">
            <TempleStat art="swords" label="Poder" current={power(current)} next={shownPower} />
            <TempleStat art="amulet" label="HP" current={current.maxHp} next={tab === "resonance" ? preview.maxHp : null} />
            <TempleStat art="weapon" label="ATQ" current={current.attack} next={tab === "resonance" ? preview.attack : null} />
            <TempleStat art="armor" label="DEF" current={current.defense} next={tab === "resonance" ? preview.defense : null} />
            <TempleStat art="boots" label="VEL" current={current.speed} next={tab === "resonance" ? preview.speed : null} />
          </div>
          <div className="temple-reference">
            {tab === "resonance" ? <><span>Equipe de referência</span><strong>Nível {referenceLevel}</strong><small>{referenceTeam.map((id) => heroById(id)?.name).filter(Boolean).join(" · ")}</small></> : <><span>Progresso permanente</span><strong>Preservado</strong><small>Nenhuma alteração ou cobrança disponível nesta aba.</small></>}
          </div>
          {skill && <div className="temple-skill"><span className="temple-skill-art"><GameArt name="oracle" /></span><div><small>Habilidade preservada</small><strong>{skill.name}</strong><span>Nv.{g.skills[base.id]?.skill ?? 1}</span></div></div>}
          <button type="button" className="temple-action" disabled={pending || tab !== "resonance"} onClick={() => commit(active ? saved.heroIds.filter((id) => id !== base.id) : [...saved.heroIds, base.id])}>
            <img src={feature.art} alt="" aria-hidden />{pending ? "SALVANDO..." : tab !== "resonance" ? "REGRAS PENDENTES" : active ? "REMOVER RESSONÂNCIA" : "ATIVAR RESSONÂNCIA"}
          </button>
          <p className="temple-message" role="status">{message || (tab === "resonance" ? `Nível permanente ${permanentLevel} · temporário ${previewLevel} · custo zero` : "Selecione Ressonância para usar o sistema já disponível.")}</p>
        </aside>

        {picker && <div className="temple-modal" role="dialog" aria-modal="true" aria-label="Selecionar heróis para Ressonância">
          <section>
            <header><div><h2>Ressonância</h2><p>Maior nível da equipe: <strong>{referenceLevel}</strong> · sem custo</p></div><button type="button" onClick={() => setPicker(false)} aria-label="Fechar seleção">×</button></header>
            <label className="temple-search"><span>Buscar herói</span><input value={query} onChange={(event) => setQuery(event.target.value.slice(0, 60))} placeholder="Digite um nome" /></label>
            <div className="temple-roster">
              {ALL_HEROES.filter((hero) => hero.name.toLowerCase().includes(query.trim().toLowerCase())).map((hero) => {
                const chosen = draft.includes(hero.id);
                return <button key={hero.id} type="button" aria-pressed={chosen} className={chosen ? "is-chosen" : ""} onClick={() => { setHeroId(hero.id); setDraft((ids) => chosen ? ids.filter((id) => id !== hero.id) : [...ids, hero.id]); }}>
                  <img src={hero.portraitAsset} alt={hero.name} /><strong>{hero.name}</strong><small>Nv.{g.heroLevels[hero.id] ?? 1}</small><span>{chosen ? "SELECIONADO" : "TOQUE PARA ESCOLHER"}</span>
                </button>;
              })}
            </div>
            <footer><span>{draft.length} {draft.length === 1 ? "herói escolhido" : "heróis escolhidos"}</span><button type="button" disabled={pending} onClick={async () => { if (await commit(draft)) setPicker(false); }}>{pending ? "SALVANDO..." : "CONFIRMAR RESSONÂNCIA"}</button></footer>
          </section>
        </div>}

        {guide && <div className="temple-modal" role="dialog" aria-modal="true" aria-label="Regras do Templo" onClick={() => setGuide(false)}>
          <section className="temple-guide" onClick={(event) => event.stopPropagation()}><h2>Como funciona</h2><img src={resonanceArt.url} alt="" /><p>A Ressonância usa o maior nível permanente da equipe exibida na prévia. Ela pode ser ativada e removida livremente, sem gastar ouro, diamantes ou fragmentos.</p><p>O nível original de cada herói continua salvo. Equipamentos, estrelas, raridade e habilidades não são duplicados.</p><button type="button" onClick={() => setGuide(false)}>ENTENDI</button></section>
        </div>}
      </main>
    </div>
  );
}

function TempleHeroCard({ hero, level, stars, rarity, label, locked = false }: { hero: HeroDef; level: number; stars: number; rarity: ReturnType<typeof currentRarity>; label: string; locked?: boolean }) {
  return <div className={`temple-hero-card ${locked ? "is-locked" : ""}`} style={{ "--temple-rarity": RARITY[rarity].color } as CSSProperties}>
    <span className="temple-card-label">{label}</span>
    <div className="temple-card-frame"><img src={hero.portraitAsset} alt={hero.name} /><strong>{RARITY[rarity].label}</strong><b>Lv.{level}</b></div>
    <HeroStars baseStars={stars} />
    <span className="temple-card-name">{hero.name}</span>
  </div>;
}

function TempleStat({ art, label, current, next }: { art: "swords" | "amulet" | "weapon" | "armor" | "boots"; label: string; current: number; next: number | null }) {
  const increased = next !== null && next > current;
  return <div><span><GameArt name={art} />{label}</span><strong>{compact(current)}</strong><i>»</i><b className={increased ? "is-up" : ""}>{next === null ? "—" : compact(next)}</b></div>;
}
