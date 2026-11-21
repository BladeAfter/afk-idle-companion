import { Link } from "@tanstack/react-router";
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
import mapArt from "@/assets/campaign/map.webp";
import { BattleView, type BattleSetup } from "./BattleView";
import { Modal } from "./Modal";
import { GameArt, type GameArtName } from "./GameArt";
import { MissionsPanel } from "./MissionsPanel";
import { GuildWarPanel } from "./GuildWarPanel";

/** Stage marker positions (% of the map area), snake path: row 1 left→right, row 2 right→left. */
const NODES: [number, number][] = [[13, 30], [32, 25], [51, 29], [70, 24], [87, 31], [86, 52], [68, 57], [50, 52], [31, 58], [13, 52]];
type StageState = "done" | "cur" | "lock";

function StageNode({ s, state, selected, onSelect, x, y }: { s: number; state: StageState; selected: boolean; onSelect: () => void; x: number; y: number }) {
  return (
    <button type="button" disabled={state === "lock"} onClick={onSelect} aria-label={`Fase ${stageLabel(s)}`} className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform duration-200 ${selected ? "z-10 scale-110" : "scale-95"}`} style={{ left: `${x}%`, top: `${y}%` }}>
      {state === "cur" && <span aria-hidden className="animate-pulse-glow absolute -top-2 h-14 w-14 rounded-full bg-gold/40 blur-md" />}
      <span className={`relative grid h-12 w-11 place-items-center rounded-t-full rounded-b-md border-2 shadow-lg ${state === "done" ? "border-gold bg-panel text-gold-soft" : state === "cur" ? "border-gold-soft bg-gold-gradient glow-gold" : "border-ink-dim/40 bg-panel-strong/80"}`}>
        <GameArt name={state === "lock" ? "lock" : "swords"} className={`h-10 w-10 ${state === "lock" ? "opacity-45 saturate-0" : ""}`} />
      </span>
      <span className={`-mt-1 rounded-md border px-1.5 font-display text-[11px] font-bold leading-4 ${state === "lock" ? "border-ink-dim/30 bg-panel-strong/90 text-ink-dim" : "border-gold/70 bg-panel-strong text-gold-soft"}`}>{stageLabel(s)}</span>
      <span className={`font-ui text-[8px] font-bold uppercase leading-3 ${state === "done" ? "text-gold-soft" : "text-ink-dim"}`}>{state === "done" ? "Concluída" : state === "cur" ? "Atual" : "Bloqueada"}</span>
    </button>
  );
}

function Reward({ art, value }: { art: GameArtName; value: string }) {
  return <div className="relative grid h-12 w-12 place-items-center rounded-lg border border-gold/50 bg-panel"><GameArt name={art} className="h-11 w-11" /><span className="absolute -bottom-1 right-0.5 rounded bg-panel-strong/90 px-0.5 font-display text-[10px] font-bold text-ink drop-shadow">{value}</span></div>;
}

function InlineArt({ name }: { name: GameArtName }) {
  return <GameArt name={name} className="inline-block h-4 w-4 align-[-3px]" />;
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
    setBattle({ allies: battleTeam(), enemies, enemyScale: enemyScale(g.stage), seed: g.stage * 31 + g.stats.battles, title: `Stage ${stageLabel(g.stage)}` });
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
    <div className="relative mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-panel-strong font-ui text-ink">
      <img src={mapArt} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-panel-strong/70 via-transparent to-panel-strong/80" />

      <header className="relative z-20 flex items-center gap-2 px-2 pt-safe pt-2">
        <Link to="/" className="game-frame rounded-full px-2.5 py-1 font-display text-[10px] font-bold text-gold-soft">Voltar</Link>
        <div className="min-w-0 flex-1"><h1 className="text-gold-gradient truncate font-display text-xl font-bold leading-6">Campaign</h1><p className="truncate text-[10px] text-ink-dim">Chapter {chapter + 1} · Clover Kingdom</p></div>
        <span className="game-frame flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold"><InlineArt name="energy" />{g.energy}</span>
        <span className="game-frame flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold"><InlineArt name="gold" />{compact(g.gold)}</span>
      </header>

      <nav className="relative z-20 mt-1.5 flex gap-2 px-2" aria-label="Atividades da Campanha">
        <button onClick={() => setMissions(true)} className="game-frame flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1 font-display text-[11px] font-bold text-gold-soft active:scale-95"><GameArt name="chest" className="h-7 w-7" />Missões</button>
        <button onClick={() => setGuildWar(true)} className="game-frame flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1 font-display text-[11px] font-bold text-gold-soft active:scale-95"><GameArt name="heroes" className="h-7 w-7" />Guerra de guildas</button>
      </nav>

      <section className="game-frame relative z-20 ml-auto mr-2 mt-2 flex w-[65%] items-center gap-1.5 rounded-xl px-2 py-1.5">
        <GameArt name="chest" className={`h-12 w-12 ${collecting ? "animate-bounce" : "animate-float"}`} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xs font-bold text-gold-soft">AFK Rewards</p>
          <p className="whitespace-nowrap text-[9px] text-ink-dim"><InlineArt name="gold" /> {compact(rate.gold)}/m · <InlineArt name="exp" /> {compact(rate.exp)}/m</p>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-panel-strong"><div className="h-full bg-gold-gradient transition-all" style={{ width: `${fill * 100}%` }} /></div>
          <p className="text-[9px] text-ink-dim"><InlineArt name="gold" /> {compact(idle.gold)} · máx. 12h</p>
        </div>
        <button onClick={collect} className="bg-gold-gradient shrink-0 rounded-lg px-2.5 py-1.5 font-display text-xs font-bold text-panel-strong active:scale-95">Coletar</button>
      </section>

      <div className="relative z-10 flex-1">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden><polyline points={pts} fill="none" stroke="var(--gold-soft)" strokeOpacity="0.35" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 6 }} /><polyline points={pts} fill="none" stroke="var(--gold)" strokeWidth="2" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" /></svg>
        {NODES.map(([x, y], i) => {
          const s = chapter * STAGES_PER_CHAPTER + i + 1;
          const state: StageState = s < g.stage ? "done" : s === g.stage ? "cur" : "lock";
          return <StageNode key={s} s={s} state={state} selected={s === sel} onSelect={() => { setSel(s); window.__lovableEvents?.track?.("project.campaign_stage_selected", { stage: s, state }); }} x={x} y={y} />;
        })}
      </div>

      <section key={sel} className="game-frame animate-fade-in relative z-20 mx-2 mb-1.5 rounded-2xl px-3 pb-2.5 pt-1.5">
        <p className="text-gold-gradient text-center font-display text-lg font-bold leading-6">Stage {stageLabel(sel)}</p>
        <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center text-center">
          <div><p className="text-[10px] text-ink-dim">Seu poder</p><p className="font-display text-base font-bold"><InlineArt name="swords" /> {compact(myPower)}</p></div>
          <p className="text-gold-gradient font-display text-2xl font-black italic">VS</p>
          <div><p className="text-[10px] text-ink-dim">Poder inimigo</p><p className={`font-display text-base font-bold ${enemyPower > myPower ? "text-alert" : "text-ink"}`}><InlineArt name="swords" /> {compact(enemyPower)}</p></div>
        </div>
        <p className="mt-1 text-center text-[10px] uppercase tracking-widest text-ink-dim">Inimigos</p>
        <div className="mt-1 flex justify-center gap-1.5">{enemies.map((h) => <div key={h.id} className="relative h-12 w-12 overflow-hidden rounded-lg border-2 border-alert/70"><img src={h.portraitAsset} alt={h.name} className="h-full w-full object-cover object-[50%_25%] grayscale-[40%] hue-rotate-180" /></div>)}</div>
        <p className="mt-1.5 text-center text-[10px] uppercase tracking-widest text-ink-dim">Recompensas</p>
        <div className="mt-1 flex justify-center gap-2"><Reward art="gold" value={compact(rew.gold)} /><Reward art="diamond" value={String(rew.diamonds)} /><Reward art="exp" value={compact(rew.exp)} /></div>
        <div className="mt-2.5 flex gap-2">
          <button onClick={() => setAdvisor(true)} aria-label="Conselheiro de batalha" className="game-frame flex shrink-0 items-center gap-1 rounded-xl px-2 font-display text-xs font-bold text-gold-soft active:scale-95"><GameArt name="oracle" className="h-8 w-8" />IA</button>
          <button onClick={fight} className="bg-gold-gradient glow-gold flex-1 rounded-xl py-2.5 font-display text-lg font-bold uppercase tracking-widest text-panel-strong transition-transform active:scale-95">{isCur ? <span className="flex items-center justify-center gap-2"><GameArt name="swords" className="h-7 w-7" />Batalhar · <GameArt name="energy" className="h-6 w-6" />{STAGE_ENERGY_COST}</span> : sel < g.stage ? "Concluída · ir para atual" : "Bloqueada"}</button>
        </div>
        {msg && <p className="mt-1 text-center text-xs text-gold-soft">{msg}</p>}
      </section>

      <ScreenTabs />
      {advisor && <AdvisorPanel stage={sel} onClose={() => setAdvisor(false)} onApply={(f) => { saveFormation(f); force((x) => x + 1); setMsg("Formação recomendada aplicada"); }} />}
      {missions && <MissionsPanel onClose={() => setMissions(false)} />}
      {guildWar && <GuildWarPanel onClose={() => setGuildWar(false)} onChallenge={challengeGuild} />}
      {battle && <BattleView setup={battle} onEnd={(win, summary) => {
        setBattle(null);
        if (battleGuild) { actions.guildBattle(win, battleGuild); setResult({ win, summary }); }
        else { setResult({ win, summary, ...(win ? { r: actions.winStage() } : {}) }); if (!win) actions.lose(); }
      }} />}
      {result && <Modal title={result.win ? "Vitória!" : "Derrota"} onClose={() => setResult(null)}>
        <div className="mb-3 rounded-xl border border-gold-deep/50 bg-panel p-3 text-center"><p className="text-[10px] uppercase tracking-widest text-ink-dim">Dano real da equipe</p><p className="font-display text-2xl font-black text-gold-soft">{compact(result.summary.allyDamage)}</p><p className="text-[10px] text-ink-dim">Dano recebido · {compact(result.summary.enemyDamage)}</p></div>
        <div className="mb-3 space-y-1">{result.summary.heroes.map((hero) => <div key={hero.id} className="flex items-center gap-2 rounded-lg bg-panel px-2 py-1"><img src={hero.portrait} alt={hero.name} className="h-8 w-8 rounded-md object-contain" /><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{hero.name}</p><p className="text-[9px] text-ink-dim">ATK {compact(hero.attack)} · DEF {compact(hero.defense)}</p></div><b className="text-xs text-gold-soft">{compact(hero.damage)}</b></div>)}</div>
        {result.r ? <p className="flex items-center justify-center gap-2 text-sm"><InlineArt name="gold" />+{compact(result.r.gold)} · <InlineArt name="exp" />+{compact(result.r.exp)} · <InlineArt name="diamond" />+{result.r.diamonds}</p> : !result.win ? <p className="text-sm text-ink-dim">Evolua seus heróis ou mude a formação e tente de novo.</p> : null}
      </Modal>}
    </div>
  );
}
