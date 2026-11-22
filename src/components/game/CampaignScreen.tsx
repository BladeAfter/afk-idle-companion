import { VictoryScreen } from "./VictoryScreen";
import searchArt from "@/assets/ui/campaign-search-ref.webp.asset.json";
import bagArt from "@/assets/ui/campaign-bag.webp.asset.json";
import medalArt from "@/assets/ui/campaign-medal.webp.asset.json";
import helpArt from "@/assets/ui/campaign-help.webp.asset.json";
import padlockArt from "@/assets/ui/campaign-padlock.webp.asset.json";
import compassArt from "@/assets/ui/campaign-compass.webp.asset.json";
import giftArt from "@/assets/ui/campaign-gift.webp.asset.json";
import shieldArt from "@/assets/ui/campaign-shield.webp.asset.json";
import pinArt from "@/assets/ui/campaign-pin.webp.asset.json";
import coinArt from "@/assets/ui/campaign-coin.webp.asset.json";
import gemArt from "@/assets/ui/campaign-gem.webp.asset.json";
import expArt from "@/assets/ui/campaign-exp.webp.asset.json";
import portraitArena from "@/assets/landscape/forest.webp.asset.json";
import { BattleFormationModal } from "./BattleFormationModal";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { IDLE_CAP_MS, STAGES_PER_CHAPTER, STAGE_ENERGY_COST, enemyScale, idleRatePerMin, stageLabel, stageRewards } from "@/game/core/economy";
import { actions, battleTeam, getGame, teamPower, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import { bossKind } from "@/game/core/monsters";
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
import { GameArt, type GameArtName } from "./GameArt";

const NODE_X = [26.6, 35.9, 45.3, 54.8, 64.2, 73.7];
type StageState = "done" | "cur" | "lock";

function StageNode({ s, state, selected, next, onSelect, x }: { s: number; state: StageState; selected: boolean; next: boolean; onSelect: () => void; x: number }) {
  return <button type="button" disabled={state === "lock"} onClick={onSelect} aria-label={`Fase ${stageLabel(s)}`} className={`campaign-reference-node is-${state} ${selected ? "is-selected" : ""} ${bossKind(s) ? `is-boss-${bossKind(s)}` : ""}`} style={{ left: `${x}%` }}>
    {bossKind(s) && <b className="campaign-node-boss">{bossKind(s) === "chapter" ? "CHEFÃO" : "CHEFE"}</b>}
    {state === "done" && <span>{stageLabel(s)}</span>}
    {state === "cur" && <i className="campaign-node-radar" />}
    {state === "lock" && <img src={padlockArt.url} alt="" className="campaign-node-lock" />}
    {next && <img src={compassArt.url} alt="" className="campaign-node-compass" />}
  </button>;
}

const REWARD_ART = { gold: coinArt.url, diamond: gemArt.url, exp: expArt.url } as Record<string, string>;
function Reward({ art, value, label }: { art: GameArtName; value: string; label: string }) {
  return <span className="campaign-reference-reward" aria-label={`${value} ${label}`}><img src={REWARD_ART[art]} alt="" /><strong>{value}</strong></span>;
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
  const [stagePage, setStagePage] = useState((g.stage - 1) % STAGES_PER_CHAPTER >= 6 ? 1 : 0);
  const [collecting, setCollecting] = useState(false);
  const [advisor, setAdvisor] = useState(false);
  const [picking, setPicking] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const update = () => { actions.tick(); setNow(Date.now()); };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    setSel(g.stage);
    setStagePage((g.stage - 1) % STAGES_PER_CHAPTER >= 6 ? 1 : 0);
  }, [g.stage]);

  const chapter = Math.floor((g.stage - 1) / STAGES_PER_CHAPTER);
  const enemies = enemyTeam(sel);
  const enemyPower = teamUnitPower(enemies, enemyScale(sel));
  const myPower = now === 0 ? 0 : teamPower();
  const rew = stageRewards(sel);
  const idle = now === 0 ? { gold: 0, exp: 0, diamonds: 0 } : actions.pendingIdle();
  const rate = idleRatePerMin(g.stage);
  const fill = now === 0 ? 0 : Math.min(1, Math.max(0, now - getGame().idleSince) / IDLE_CAP_MS);
  const isCur = sel === g.stage;
  const visibleStages = Array.from({ length: 6 }, (_, i) => chapter * STAGES_PER_CHAPTER + stagePage * 6 + i + 1);

  const selectStage = (s: number, state: StageState) => {
    setSel(s);
    window.__lovableEvents?.track?.("project.campaign_stage_selected", { stage: s, state });
  };
  const openPick = () => { if (!isCur) { setSel(g.stage); return; } setPicking(true); };
  const fight = () => {
    setPicking(false);
    if (!isCur) { setSel(g.stage); return; }
    if (!actions.spendEnergy(STAGE_ENERGY_COST)) { setMsg("Energia insuficiente"); return; }
    setMsg(null);
    setBattleGuild(null);
    window.__lovableEvents?.track?.("project.campaign_battle_started", { stage: g.stage, energy_cost: STAGE_ENERGY_COST });
    setBattle({ allies: battleTeam(), enemies, enemyScale: enemyScale(g.stage), seed: g.stage * 31 + g.stats.battles, scene: g.stage, title: `Fase ${stageLabel(g.stage)}${bossKind(g.stage) === "chapter" ? " · CHEFÃO" : bossKind(g.stage) ? " · CHEFE" : ""}` });
  };
  const collect = () => {
    const l = actions.claimIdle(); setCollecting(true);
    window.__lovableEvents?.track?.("project.afk_rewards_claimed", { gold: l.gold, exp: l.exp, diamonds: l.diamonds });
    setMsg(`+${compact(l.gold)} ouro · +${compact(l.exp)} EXP`);
    setTimeout(() => setCollecting(false), 600);
  };
  const challengeGuild = (guild: GuildOpponent) => {
    setGuildWar(false); setResult(null); setBattleGuild(guild.id);
    setBattle({ allies: battleTeam(), enemies: enemyTeam(guild.seed), enemyScale: guild.enemyScale, seed: guild.seed + g.guild.wins + g.guild.losses, title: `Guilda · ${guild.name}` });
  };

  return (
    <LandscapeStage scene="campaign" portraitScene="map" portrait stageClassName="campaign-portrait-stage" resources={false} label={`Campanha · Reino ${chapter + 1}`}>
      <div className="campaign-portrait-topbar">
        <Link to="/" aria-label="Voltar para Home" className="reference-hotspot campaign-reference-back"><span className="campaign-portrait-only">‹</span></Link>
        <span className="campaign-reference-resource is-gold"><GameArt name="gold" className="campaign-portrait-only campaign-resource-art" />{compact(g.gold)}</span>
        <span className="campaign-reference-resource is-diamond"><GameArt name="diamond" className="campaign-portrait-only campaign-resource-art" />{compact(g.diamonds)}</span>
        <button onClick={() => setGuildWar(true)} aria-label="Guerra de guildas" className="reference-hotspot campaign-reference-top is-guild"><img src={medalArt.url} alt="" className="campaign-top-art" /></button>
        <button onClick={() => setAdvisor(true)} aria-label="Conselheiro de batalha" className="reference-hotspot campaign-reference-top is-advisor"><img src={helpArt.url} alt="" className="campaign-top-art" /></button>
      </div>

      <section className="campaign-reference-header" aria-label={`Recompensas da fase ${stageLabel(sel)}`}>
        <button type="button" onClick={() => setStagePage((p) => p === 0 ? 1 : 0)} className="campaign-reference-search" aria-label="Ver outras fases"><img src={searchArt.url} alt="" /></button>
        <div className="campaign-reference-title"><span>Floresta Sara</span></div>
        <div className="campaign-reference-rewards"><Reward art="gold" value={compact(idle.gold)} label="ouro acumulado" /><Reward art="diamond" value={String(idle.diamonds)} label="diamantes acumulados" /><Reward art="exp" value={compact(idle.exp)} label="EXP acumulada" /></div>
        <button onClick={collect} disabled={idle.gold <= 0 && idle.exp <= 0} className={`campaign-reference-obtain ${collecting ? "is-collecting" : ""}`}>Obter</button>
      </section>

      <section key={sel} className="campaign-reference-details animate-fade-in">
        <img src={portraitArena.url} alt="" aria-hidden className="campaign-portrait-arena-bg campaign-portrait-only" />
        <div className="campaign-reference-powers campaign-portrait-only"><span>Seu poder <strong>{compact(myPower)}</strong></span><b>VS</b><span>Inimigo <strong>{compact(enemyPower)}</strong></span></div>
        <div className="campaign-idle-scene" aria-label={`Seu poder ${compact(myPower)} contra ${compact(enemyPower)}`}>
          {(now === 0 ? [] : battleTeam().slice(0, 2)).map((h, i) => <img key={h.id} src={h.battleAsset ?? h.portraitAsset} alt={h.name} className="is-ally" style={{ left: `${4 + i * 13}%`, animationDelay: `${i * 0.9}s` }} />)}
          {enemies.slice(0, 3).map((h, i) => <img key={h.id} src={h.battleAsset ?? h.portraitAsset} alt={h.name} className={h.universe === "monsters" ? "is-enemy is-monster" : "is-enemy"} style={{ left: `${56 + i * 14}%`, animationDelay: `${0.45 + i * 0.6}s` }} />)}
          <span className="campaign-idle-slash" />
        </div>
      </section>
      <button onClick={fight} className="reference-hotspot campaign-reference-accelerate" aria-label="Acelerar batalha"><span>Acelerar</span></button>

      <div className="campaign-action-bar">
        <button onClick={() => setMissions(true)} className="integrated-art-button campaign-reference-main-action is-rewards"><img src={giftArt.url} alt="" className="campaign-bar-art" /><span>Prêmio da<br />Fase</span></button>
        <Link to="/formation" className="integrated-art-button campaign-reference-main-action is-heroes"><img src={shieldArt.url} alt="" className="campaign-bar-art" /><span>Herói</span></Link>
        <button onClick={openPick} className="integrated-art-button campaign-reference-main-action is-battle"><span>{isCur ? "Batalha" : sel < g.stage ? "Passado" : "Bloqueada"}</span></button>
        <button onClick={() => setStagePage((p) => p === 0 ? 1 : 0)} className="integrated-art-button campaign-reference-main-action is-map"><img src={pinArt.url} alt="" className="campaign-bar-art" /><span>Mapa</span></button>
        <button onClick={collect} className="integrated-art-button campaign-reference-main-action is-afk" title={`${compact(rate.gold)} ouro/m · ${compact(rate.exp)} EXP/m · máximo 12h`}><img src={bagArt.url} alt="" className="campaign-bar-art" /><span>Ganhos</span>{fill > 0 && idle.gold > 0 && <em className="campaign-bar-dot" aria-label="Ganhos disponíveis" />}</button>
      </div>
      {picking && <BattleFormationModal onClose={() => setPicking(false)} onFight={fight} />}
      {msg && <p className="campaign-reference-message">{msg}</p>}

      <nav className="campaign-reference-nav" aria-label="Fases da Campanha">
        {visibleStages.map((s, i) => {
          const state: StageState = s < g.stage ? "done" : s === g.stage ? "cur" : "lock";
          return <StageNode key={s} s={s} state={state} selected={s === sel} next={s === g.stage + 1} onSelect={() => selectStage(s, state)} x={NODE_X[i] ?? 26.6} />;
        })}
      </nav>

      {advisor && <AdvisorPanel stage={sel} onClose={() => setAdvisor(false)} onApply={(f) => { saveFormation(f); force((x) => x + 1); setMsg("Formação recomendada aplicada"); }} />}
      {missions && <MissionsPanel onClose={() => setMissions(false)} />}
      {guildWar && <GuildWarPanel onClose={() => setGuildWar(false)} onChallenge={challengeGuild} />}
      {battle && <BattleView setup={battle} overlay={result?.win ? <VictoryScreen stage={stageLabel(Math.max(1, g.stage - (result.r ? 1 : 0)))} rewards={result.r} damage={result.summary.allyDamage} onClose={() => { setResult(null); setBattle(null); }} /> : null} onEnd={(win, summary) => {
        if (!win) setBattle(null);
        if (battleGuild) { actions.guildBattle(win, battleGuild); setResult({ win, summary }); }
        else { setResult({ win, summary, ...(win ? { r: actions.winStage() } : {}) }); if (!win) actions.lose(); }
      }} />}
      {result && !result.win && <Modal title="Derrota" onClose={() => setResult(null)}>
        <div className="mb-3 rounded-xl border border-gold-deep/50 bg-panel p-3 text-center text-ink"><p className="text-[10px] uppercase tracking-widest text-ink-dim">Dano real da equipe</p><p className="font-display text-2xl font-black text-gold-soft">{compact(result.summary.allyDamage)}</p><p className="text-[10px] text-ink-dim">Dano recebido · {compact(result.summary.enemyDamage)}</p></div>
        <div className="mb-3 space-y-1">{result.summary.heroes.map((hero) => <div key={hero.id} className="flex items-center gap-2 rounded-lg bg-panel px-2 py-1 text-ink"><img src={hero.portrait} alt={hero.name} className="h-8 w-8 rounded-md object-contain" /><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{hero.name}</p><p className="text-[9px] text-ink-dim">ATK {compact(hero.attack)} · DEF {compact(hero.defense)}</p></div><b className="text-xs text-gold-soft">{compact(hero.damage)}</b></div>)}</div>
        {result.r ? <p className="text-center text-sm font-bold">+{compact(result.r.gold)} ouro · +{compact(result.r.exp)} EXP · +{result.r.diamonds} diamantes</p> : !result.win ? <p className="text-sm">Evolua seus heróis ou mude a formação e tente de novo.</p> : null}
      </Modal>}
    </LandscapeStage>
  );
}
