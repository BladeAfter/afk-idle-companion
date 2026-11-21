import { useEffect, useState } from "react";
import { IDLE_CAP_MS, STAGES_PER_CHAPTER, STAGE_ENERGY_COST, enemyScale, idleRatePerMin, stageLabel, stageRewards } from "@/game/core/economy";
import { actions, battleTeam, getGame, teamPower, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import { teamUnitPower, type BattleSummary } from "@/game/core/battle";
import type { GuildOpponent } from "@/game/core/guild";
import { saveFormation } from "@/game/heroes/formation";
import { AdvisorPanel } from "./AdvisorPanel";
import { ScreenTabs } from "./ScreenTabs";
import { compact } from "@/lib/format";
import { BattleView, type BattleSetup } from "./BattleView";
import { Modal } from "./Modal";
import { GameArt, type GameArtName } from "./GameArt";
import { MissionsPanel } from "./MissionsPanel";
import { GuildWarPanel } from "./GuildWarPanel";
import { LandscapeStage } from "./LandscapeStage";

const NODES: [number, number][] = [[9, 32], [23, 24], [38, 32], [52, 24], [61, 39], [57, 60], [43, 68], [29, 60], [17, 70], [7, 60]];
type StageState = "done" | "cur" | "lock";

function StageNode({ s, state, selected, onSelect, x, y }: { s: number; state: StageState; selected: boolean; onSelect: () => void; x: number; y: number }) {
  return (
    <button type="button" disabled={state === "lock"} onClick={onSelect} aria-label={`Fase ${stageLabel(s)}`} className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform ${selected ? "z-10 scale-110" : "scale-95"}`} style={{ left: `${x}%`, top: `${y}%` }}>
      {state === "cur" && <span aria-hidden className="animate-pulse-glow absolute -top-2 h-[4cqw] w-[4cqw] rounded-full bg-gold/40 blur-md" />}
      <span className={`reference-circle-button relative grid h-[3.7cqw] w-[3.7cqw] place-items-center ${state === "lock" ? "opacity-45 saturate-0" : ""}`}>
        <GameArt name={state === "lock" ? "lock" : "swords"} className="h-[2.7cqw] w-[2.7cqw]" />
      </span>
      <span className="reference-location-label -mt-[0.2cqw] rounded-full px-[0.6cqw] font-display text-[0.85cqw] font-bold text-gold-soft">{stageLabel(s)}</span>
    </button>
  );
}

function Reward({ art, value }: { art: GameArtName; value: string }) {
  return <div className="relative grid h-[3.3cqw] w-[3.3cqw] place-items-center rounded-[0.6cqw] border border-gold-deep bg-wood-dark/30"><GameArt name={art} className="h-[2.8cqw] w-[2.8cqw]" /><span className="absolute -bottom-[0.4cqw] right-0 rounded bg-wood-dark px-[0.25cqw] font-ui text-[0.7cqw] font-bold text-parchment">{value}</span></div>;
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
  const myPower = teamPower();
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
    <LandscapeStage scene="map" title={`Campanha · Reino ${chapter + 1}`} back>
      <div className="absolute bottom-[16%] left-[3%] top-[13%] w-[61%]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden><polyline points={pts} fill="none" stroke="var(--gold-soft)" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="3 2" vectorEffect="non-scaling-stroke" /></svg>
        {NODES.map(([x, y], i) => {
          const s = chapter * STAGES_PER_CHAPTER + i + 1;
          const state: StageState = s < g.stage ? "done" : s === g.stage ? "cur" : "lock";
          return <StageNode key={s} s={s} state={state} selected={s === sel} onSelect={() => { setSel(s); window.__lovableEvents?.track?.("project.campaign_stage_selected", { stage: s, state }); }} x={x} y={y} />;
        })}
      </div>

      <div className="absolute left-[2%] top-[12%] flex gap-[0.7cqw]">
        <button onClick={() => setMissions(true)} className="reference-button flex items-center gap-[0.4cqw] rounded-full px-[1cqw] py-[0.4cqw] font-display text-[0.9cqw] font-black"><GameArt name="chest" className="h-[2cqw] w-[2cqw]" />Missões</button>
        <button onClick={() => setGuildWar(true)} className="reference-button flex items-center gap-[0.4cqw] rounded-full px-[1cqw] py-[0.4cqw] font-display text-[0.9cqw] font-black"><GameArt name="heroes" className="h-[2cqw] w-[2cqw]" />Guildas</button>
      </div>

      <section key={sel} className="reference-panel animate-fade-in absolute bottom-[16%] right-[2%] top-[13%] flex w-[32%] flex-col p-[1.2%] text-wood-dark">
        <h2 className="text-center font-display text-[1.8cqw] font-black">Fase {stageLabel(sel)}</h2>
        <div className="mt-[2%] grid grid-cols-[1fr_auto_1fr] items-center text-center">
          <div><p className="text-[0.85cqw]">Seu poder</p><p className="font-display text-[1.15cqw] font-black">{compact(myPower)}</p></div>
          <p className="font-display text-[1.6cqw] font-black italic">VS</p>
          <div><p className="text-[0.85cqw]">Poder inimigo</p><p className={`font-display text-[1.15cqw] font-black ${enemyPower > myPower ? "text-alert" : ""}`}>{compact(enemyPower)}</p></div>
        </div>
        <p className="mt-[3%] text-center text-[0.8cqw] font-black uppercase">Inimigos</p>
        <div className="mt-[1%] flex justify-center gap-[0.4cqw]">{enemies.map((h) => <div key={h.id} className="h-[3.2cqw] w-[3.2cqw] overflow-hidden rounded-[0.5cqw] border-2 border-gold-deep bg-wood"><img src={h.portraitAsset} alt={h.name} className="h-full w-full object-contain" /></div>)}</div>
        <p className="mt-[3%] text-center text-[0.8cqw] font-black uppercase">Recompensas</p>
        <div className="mt-[1%] flex justify-center gap-[0.8cqw]"><Reward art="gold" value={compact(rew.gold)} /><Reward art="diamond" value={String(rew.diamonds)} /><Reward art="exp" value={compact(rew.exp)} /></div>
        <div className="mt-auto flex gap-[0.6cqw] pt-[3%]">
          <button onClick={() => setAdvisor(true)} aria-label="Conselheiro de batalha" className="reference-button flex items-center gap-[0.3cqw] rounded-[0.7cqw] px-[0.7cqw] font-display text-[0.85cqw] font-black"><GameArt name="oracle" className="h-[2.2cqw] w-[2.2cqw]" />IA</button>
          <button onClick={fight} className="reference-button-green flex flex-1 items-center justify-center gap-[0.5cqw] rounded-[0.7cqw] py-[0.6cqw] font-display text-[1.25cqw] font-black"><GameArt name="swords" className="h-[2.2cqw] w-[2.2cqw]" />{isCur ? `Batalha · ${STAGE_ENERGY_COST}` : sel < g.stage ? "Ir para atual" : "Bloqueada"}</button>
        </div>
        {msg && <p className="mt-[1%] text-center text-[0.75cqw] font-bold">{msg}</p>}
      </section>

      <section className="reference-panel absolute bottom-[3%] left-[3%] flex h-[12%] w-[60%] items-center gap-[1cqw] px-[1.2%]">
        <GameArt name="chest" className={`h-[4.5cqw] w-[4.5cqw] ${collecting ? "animate-bounce" : "animate-float"}`} />
        <div className="min-w-0 flex-1"><p className="font-display text-[1.05cqw] font-black">Recompensas AFK</p><p className="text-[0.8cqw]">{compact(rate.gold)} ouro/m · {compact(rate.exp)} EXP/m · máx. 12h</p><div className="mt-[0.3cqw] h-[0.55cqw] overflow-hidden rounded-full bg-wood-dark"><div className="h-full bg-gold-gradient" style={{ width: `${fill * 100}%` }} /></div></div>
        <span className="font-ui text-[0.9cqw] font-black">+{compact(idle.gold)}</span>
        <button onClick={collect} className="reference-button-green rounded-[0.7cqw] px-[1.4cqw] py-[0.6cqw] font-display text-[1cqw] font-black">Obter</button>
      </section>

      <div className="absolute bottom-0 right-[2%] z-30 w-[31%]"><ScreenTabs /></div>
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
