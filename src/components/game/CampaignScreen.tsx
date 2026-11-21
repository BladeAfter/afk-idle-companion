import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { IDLE_CAP_MS, STAGES_PER_CHAPTER, STAGE_ENERGY_COST, enemyScale, idleRatePerMin, stageLabel, stageRewards } from "@/game/core/economy";
import { actions, battleTeam, getGame, teamPower, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import { teamUnitPower, type BattleSummary } from "@/game/core/battle";
import type { GuildOpponent } from "@/game/core/guild";
import { saveFormation } from "@/game/heroes/formation";
import { AdvisorPanel } from "./AdvisorPanel";
import { compact } from "@/lib/format";
import { BattleView, type BattleSetup } from "./BattleView";
import { Modal } from "./Modal";
import { MissionsPanel } from "./MissionsPanel";
import { GuildWarPanel } from "./GuildWarPanel";
import { LandscapeStage } from "./LandscapeStage";

const NODES: [number, number][] = [[9, 32], [23, 24], [38, 32], [52, 24], [61, 39], [57, 60], [43, 68], [29, 60], [17, 70], [7, 60]];
type StageState = "done" | "cur" | "lock";

function StageNode({ s, state, selected, onSelect, x, y }: { s: number; state: StageState; selected: boolean; onSelect: () => void; x: number; y: number }) {
  return (
    <button type="button" disabled={state === "lock"} onClick={onSelect} aria-label={`Fase ${stageLabel(s)}`} className={`campaign-reference-node ${selected ? "is-selected" : ""} ${state === "lock" ? "is-locked" : ""}`} style={{ left: `${x}%`, top: `${y}%` }}>
      {stageLabel(s)}
    </button>
  );
}

function Reward({ label, value }: { label: string; value: string }) {
  return <span className="campaign-reference-reward"><small>{label}</small><strong>{value}</strong></span>;
}

export function CampaignScreen() {
  const g = useGame();
  const [, force] = useState(0);
  const [battle, setBattle] = useState<BattleSetup | null>(null);
  const [result, setResult] = useState<null | { win: boolean; summary: BattleSummary; r?: ReturnType<typeof stageRewards> }>(null);
  const [battleGuild, setBattleGuild] = useState<string | null>(null);
  const [missions, setMissions] = useState(false);
  const [guildWar, setGuildWar] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [sel, setSel] = useState(g.stage);
  const [collecting, setCollecting] = useState(false);
  const [advisor, setAdvisor] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const update = () => { actions.tick(); setNow(Date.now()); };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { setSel(g.stage); }, [g.stage]);

  const chapter = Math.floor((g.stage - 1) / STAGES_PER_CHAPTER);
  const enemies = enemyTeam(sel);
  const enemyPower = teamUnitPower(enemies, enemyScale(sel));
  const myPower = now === 0 ? 0 : teamPower();
  const rew = stageRewards(sel);
  const idle = now === 0 ? { gold: 0, exp: 0, diamonds: 0 } : actions.pendingIdle();
  const rate = idleRatePerMin(g.stage);
  const fill = now === 0 ? 0 : Math.min(1, Math.max(0, now - getGame().idleSince) / IDLE_CAP_MS);
  const isCur = sel === g.stage;

  const fight = () => {
    if (!isCur) { setSel(g.stage); return; }
    if (!actions.spendEnergy(STAGE_ENERGY_COST)) { setMsg("Energia insuficiente"); return; }
    setMsg(null);
    setBattleGuild(null);
    window.__lovableEvents?.track?.("project.campaign_battle_started", { stage: g.stage, energy_cost: STAGE_ENERGY_COST });
    setBattle({ allies: battleTeam(), enemies, enemyScale: enemyScale(g.stage), seed: g.stage * 31 + g.stats.battles, title: `Fase ${stageLabel(g.stage)}` });
  };
  const collect = () => {
    const l = actions.claimIdle(); setCollecting(true);
    window.__lovableEvents?.track?.("project.afk_rewards_claimed", { gold: l.gold, exp: l.exp, diamonds: l.diamonds }); setMsg(`+${compact(l.gold)} ouro · +${compact(l.exp)} EXP`);
    setTimeout(() => setCollecting(false), 600);
  };
  const challengeGuild = (guild: GuildOpponent) => {
    setGuildWar(false); setResult(null); setBattleGuild(guild.id);
    setBattle({ allies: battleTeam(), enemies: enemyTeam(guild.seed), enemyScale: guild.enemyScale, seed: guild.seed + g.guild.wins + g.guild.losses, title: `Guilda · ${guild.name}` });
  };
  const pts = NODES.map(([x, y]) => `${x},${y}`).join(" ");

  return (
    <LandscapeStage scene="campaign" resources={false} label={`Campanha · Reino ${chapter + 1}`}>
      <Link to="/" aria-label="Voltar para Home" className="reference-hotspot campaign-reference-back" />
      <span className="campaign-reference-resource is-gold">{compact(g.gold)}</span>
      <span className="campaign-reference-resource is-diamond">{compact(g.diamonds)}</span>
      <span className="campaign-reference-round-value is-energy" aria-label={`Energia ${g.energy}`}>{g.energy}</span>
      <span className="campaign-reference-round-value is-stage">{stageLabel(sel)}</span>

      <div className="campaign-reference-map">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden><polyline points={pts} fill="none" stroke="var(--gold-soft)" strokeOpacity="0.75" strokeWidth="2" strokeDasharray="3 2" vectorEffect="non-scaling-stroke" /></svg>
        {NODES.map(([x, y], i) => {
          const s = chapter * STAGES_PER_CHAPTER + i + 1;
          const state: StageState = s < g.stage ? "done" : s === g.stage ? "cur" : "lock";
          return <StageNode key={s} s={s} state={state} selected={s === sel} onSelect={() => { setSel(s); window.__lovableEvents?.track?.("project.campaign_stage_selected", { stage: s, state }); }} x={x} y={y} />;
        })}
      </div>

      <section key={sel} className="campaign-reference-details animate-fade-in">
        <h1>Fase {stageLabel(sel)}</h1>
        <div className="campaign-reference-powers">
          <span>Seu poder<strong>{now === 0 ? "—" : compact(myPower)}</strong></span>
          <b>VS</b>
          <span>Poder inimigo<strong className={enemyPower > myPower ? "text-alert" : ""}>{compact(enemyPower)}</strong></span>
        </div>
        <p>Inimigos</p>
        <div className="campaign-reference-enemies">{enemies.map((h) => <img key={h.id} src={h.portraitAsset} alt={h.name} />)}</div>
        <p>Recompensas</p>
        <div className="campaign-reference-rewards"><Reward label="Ouro" value={compact(rew.gold)} /><Reward label="Diamantes" value={String(rew.diamonds)} /><Reward label="EXP" value={compact(rew.exp)} /></div>
      </section>

      <Link to="/formation" className="integrated-art-button campaign-reference-main-action is-formation">Formação</Link>
      <Link to="/heroes" className="integrated-art-button campaign-reference-main-action is-heroes">Heróis</Link>
      <button onClick={fight} className="integrated-art-button campaign-reference-main-action is-battle">{isCur ? `Batalha · ${STAGE_ENERGY_COST}` : sel < g.stage ? "Ir para atual" : "Bloqueada"}</button>
      <button onClick={collect} className={`integrated-art-button campaign-reference-main-action is-afk ${collecting ? "is-collecting" : ""}`} title={`${compact(rate.gold)} ouro/m · ${compact(rate.exp)} EXP/m · máximo 12h`}>
        <span>Obter AFK</span><small>+{compact(idle.gold)}</small><i><b style={{ width: `${fill * 100}%` }} /></i>
      </button>
      <button onClick={() => setAdvisor(true)} aria-label="Conselheiro de batalha" className="integrated-art-button campaign-reference-main-action is-advisor">IA</button>
      {msg && <p className="campaign-reference-message">{msg}</p>}

      <nav className="campaign-reference-nav" aria-label="Navegação da Campanha">
        <Link to="/" className="integrated-art-button is-home">Home</Link>
        <Link to="/heroes" className="integrated-art-button is-heroes">Heróis</Link>
        <Link to="/campaign" aria-current="page" className="integrated-art-button is-campaign">Campanha</Link>
        <Link to="/formation" className="integrated-art-button is-formation">Formação</Link>
        <button onClick={() => setMissions(true)} className="integrated-art-button is-missions">Missões</button>
        <button onClick={() => setGuildWar(true)} className="integrated-art-button is-guilds">Guildas</button>
      </nav>

      {advisor && <AdvisorPanel stage={sel} onClose={() => setAdvisor(false)} onApply={(f) => { saveFormation(f); force((x) => x + 1); setMsg("Formação recomendada aplicada"); }} />}
      {missions && <MissionsPanel onClose={() => setMissions(false)} />}
      {guildWar && <GuildWarPanel onClose={() => setGuildWar(false)} onChallenge={challengeGuild} />}
      {battle && <BattleView setup={battle} onEnd={(win, summary) => {
        setBattle(null);
        if (battleGuild) { actions.guildBattle(win, battleGuild); setResult({ win, summary }); }
        else { setResult({ win, summary, ...(win ? { r: actions.winStage() } : {}) }); if (!win) actions.lose(); }
      }} />}
      {result && <Modal title={result.win ? "Vitória!" : "Derrota"} onClose={() => setResult(null)}>
        <div className="mb-3 rounded-xl border border-gold-deep/50 bg-panel p-3 text-center text-ink"><p className="text-[10px] uppercase tracking-widest text-ink-dim">Dano real da equipe</p><p className="font-display text-2xl font-black text-gold-soft">{compact(result.summary.allyDamage)}</p><p className="text-[10px] text-ink-dim">Dano recebido · {compact(result.summary.enemyDamage)}</p></div>
        <div className="mb-3 space-y-1">{result.summary.heroes.map((hero) => <div key={hero.id} className="flex items-center gap-2 rounded-lg bg-panel px-2 py-1 text-ink"><img src={hero.portrait} alt={hero.name} className="h-8 w-8 rounded-md object-contain" /><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{hero.name}</p><p className="text-[9px] text-ink-dim">ATK {compact(hero.attack)} · DEF {compact(hero.defense)}</p></div><b className="text-xs text-gold-soft">{compact(hero.damage)}</b></div>)}</div>
        {result.r ? <p className="text-center text-sm font-bold">+{compact(result.r.gold)} ouro · +{compact(result.r.exp)} EXP · +{result.r.diamonds} diamantes</p> : !result.win ? <p className="text-sm">Evolua seus heróis ou mude a formação e tente de novo.</p> : null}
      </Modal>}
    </LandscapeStage>
  );
}
