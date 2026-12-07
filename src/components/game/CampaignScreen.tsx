import { AfkPreviewUnit } from "./AfkPreviewUnit";
import { useI18n as useInterfaceLanguage } from "@/i18n";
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
import { BattleFormationModal } from "./BattleFormationModal";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { idleCapMs, STAGES_PER_CHAPTER, STAGE_ENERGY_COST, idleRatePerMin, stageLabel, stageRewards } from "@/game/core/economy";
import { effectiveVipLevel } from "@/game/core/vip";
import { actions, battleTeam, getGame, teamPower, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import { bossKind } from "@/game/core/monsters";
import { progressionEnemyScale, progressionEnemyTeam } from "@/game/core/bossEncounters";
import { usePveDifficulty } from "@/game/core/difficultyClient";
import type { PveDifficultyConfig } from "@/game/core/difficulty";
import { PveStageIntel } from "./PveStageIntel";
import { encounterCategory, hasBoss } from "@/game/core/bossRules";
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
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { launchPve, playLocalEncounter } from "@/game/core/launchPve";
import { Leaf } from "lucide-react";
import afkBackdrop from "@/assets/afk/afk-backdrop.webp.asset.json";
import afkArena from "@/assets/afk/afk-arena.webp.asset.json";
import afkHeaderFrame from "@/assets/afk/afk-header-frame.webp.asset.json";
import afkPowerBar from "@/assets/afk/afk-power-bar.webp.asset.json";
import afkArenaFrame from "@/assets/afk/afk-arena-frame.webp.asset.json";
import afkRewardsPanel from "@/assets/afk/afk-rewards-panel.webp.asset.json";
import afkActionTab from "@/assets/afk/afk-action-tab.webp.asset.json";
import afkBattleMedallion from "@/assets/afk/afk-battle-medallion.webp.asset.json";

const NODE_X = [26.6, 35.9, 45.3, 54.8, 64.2, 73.7];
type StageState = "done" | "cur" | "lock";

function StageNode({ s, state, selected, next, onSelect, x, config }: { s: number; state: StageState; selected: boolean; next: boolean; onSelect: () => void; x: number; config: PveDifficultyConfig }) {
  const { t } = useI18n();
  return <button type="button" disabled={state === "lock"} onClick={onSelect} aria-label={t("campaign.stage", { s: stageLabel(s) })} className={`campaign-reference-node is-${state} ${selected ? "is-selected" : ""} ${hasBoss(s, "campaign", config) ? `is-boss-${bossKind(s) ?? "chapter"}` : ""}`} style={{ left: `${x}%` }}>
    {hasBoss(s, "campaign", config) && <b className="campaign-node-boss">{t(`boss.category.${encounterCategory(s, "campaign", config)}`)}</b>}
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
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const difficulty = usePveDifficulty();
  const { t } = useI18n();
  const [, force] = useState(0);
  const [battle, setBattle] = useState<BattleSetup | null>(null);
  const [result, setResult] = useState<null | { win: boolean; summary: BattleSummary; r?: ReturnType<typeof stageRewards> }>(null);
  const [battleGuild, setBattleGuild] = useState<string | null>(null);
  const [verified, setVerified] = useState<{ rewards: ReturnType<typeof stageRewards> | null } | null>(null);
  const launching = useRef(false);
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
  const enemies = progressionEnemyTeam(sel, "campaign", difficulty);
  const selectedEnemyScale = progressionEnemyScale(sel, "campaign", difficulty);
  const enemyPower = teamUnitPower(enemies, selectedEnemyScale);
  const myPower = now === 0 ? 0 : teamPower();
  const rew = stageRewards(sel);
  const idle = now === 0 ? { gold: 0, exp: 0, diamonds: 0 } : actions.pendingIdle();
  const rate = idleRatePerMin(g.stage);
  const fill = now === 0 ? 0 : Math.min(1, Math.max(0, now - getGame().idleSince) / idleCapMs(effectiveVipLevel(g.vip, g.vipExp)));
  const isCur = sel === g.stage;
  const visibleStages = Array.from({ length: 6 }, (_, i) => chapter * STAGES_PER_CHAPTER + stagePage * 6 + i + 1);

  const selectStage = (s: number, state: StageState) => {
    setSel(s);
    window.__lovableEvents?.track?.("project.campaign_stage_selected", { stage: s, state });
  };
  const openPick = () => { if (!isCur) { setSel(g.stage); return; } setPicking(true); };
  const fight = async () => {
    if (launching.current || battle) return;
    setPicking(false);
    if (!isCur) { setSel(g.stage); return; }
    if (g.energy < STAGE_ENERGY_COST) { setMsg(t("campaign.no_energy")); return; }
    const encounter = { mode: "campaign" as const, index: g.stage };
    const seed = g.stage * 31 + g.stats.battles;
    launching.current = true;
    setMsg(null);
    setBattleGuild(null);
    try {
      const receipt = await launchPve(encounter);
      if (!receipt && !actions.spendEnergy(STAGE_ENERGY_COST)) { setMsg(t("campaign.no_energy")); return; }
      setVerified(receipt);
      window.__lovableEvents?.track?.("project.campaign_battle_started", { stage: g.stage, energy_cost: STAGE_ENERGY_COST });
      const title = t("campaign.stage", { s: stageLabel(g.stage) });
      setBattle({ allies: battleTeam(), enemies, enemyScale: selectedEnemyScale, seed, scene: g.stage, title, result: receipt?.result ?? playLocalEncounter(encounter, seed, difficulty) });
    } catch (error) {
      setMsg(error instanceof Error && error.message === "Not enough energy" ? t("campaign.no_energy") : t("class.battle_changed"));
    } finally {
      launching.current = false;
    }
  };
  const collect = () => {
    const l = actions.claimIdle(); setCollecting(true);
    window.__lovableEvents?.track?.("project.afk_rewards_claimed", { gold: l.gold, exp: l.exp, diamonds: l.diamonds });
    setMsg(t("campaign.collected", { gold: compact(l.gold), exp: compact(l.exp) }));
    setTimeout(() => setCollecting(false), 600);
  };
  const challengeGuild = async (guild: GuildOpponent) => {
    if (launching.current || battle) return;
    launching.current = true;
    setGuildWar(false); setResult(null); setBattleGuild(guild.id);
    const encounter = { mode: "skirmish" as const, opponentId: guild.id };
    const seed = guild.seed + g.guild.wins + g.guild.losses;
    try {
      const receipt = await launchPve(encounter);
      setVerified(receipt);
      setBattle({ allies: battleTeam(), enemies: enemyTeam(guild.seed), enemyScale: guild.enemyScale, seed, title: t("campaign.guild_battle", { name: guild.name }), result: receipt?.result ?? playLocalEncounter(encounter, seed) });
    } catch {
      setMsg(t("class.battle_changed"));
    } finally {
      launching.current = false;
    }
  };

  return (
    <LandscapeStage scene="campaign" portraitScene="map" portrait stageClassName="campaign-portrait-stage" resources={false} label={t("campaign.label", { n: chapter + 1 })}>
      <img src={afkBackdrop.url} alt="" aria-hidden className="campaign-afk-backdrop" />
      <div className="campaign-portrait-topbar">
        <Link to="/" aria-label={t("common.back_home")} className="reference-hotspot campaign-reference-back"><span className="campaign-portrait-only">‹</span></Link>
        <span className="campaign-reference-resource is-gold"><GameArt name="gold" className="campaign-portrait-only campaign-resource-art" />{compact(g.gold)}</span>
        <span className="campaign-reference-resource is-diamond"><GameArt name="diamond" className="campaign-portrait-only campaign-resource-art" />{compact(g.diamonds)}</span>
        <button onClick={() => setGuildWar(true)} aria-label={t("campaign.guild_war")} className="reference-hotspot campaign-reference-top is-guild"><img src={medalArt.url} alt="" className="campaign-top-art" /></button>
        <button onClick={() => setAdvisor(true)} aria-label={t("campaign.advisor")} className="reference-hotspot campaign-reference-top is-advisor"><img src={helpArt.url} alt="" className="campaign-top-art" /></button>
      </div>

      <section className="campaign-reference-header" aria-label={t("campaign.stage_rewards", { s: stageLabel(sel) })}>
        <img src={afkHeaderFrame.url} alt="" aria-hidden className="campaign-afk-art" />
        <button type="button" onClick={() => setStagePage((p) => p === 0 ? 1 : 0)} className="campaign-reference-search" aria-label={t("campaign.other_stages")}><img src={searchArt.url} alt="" /></button>
        <div className="campaign-reference-title"><span><Leaf aria-hidden className="campaign-afk-region-icon" />{t("campaign.region")}</span></div>
        <div className="campaign-reference-rewards"><Reward art="gold" value={t("campaign.per_hour", { value: compact(rate.gold * 60) })} label={t("campaign.acc_gold")} /><Reward art="exp" value={t("campaign.per_hour", { value: compact(rate.exp * 60) })} label={t("campaign.acc_exp")} /><Reward art="diamond" value={t("campaign.per_hour", { value: compact(rate.diamonds * 60) })} label={t("campaign.acc_diamonds")} /></div>
        <Button variant="ghost" onClick={collect} disabled={idle.gold <= 0 && idle.exp <= 0} className={`campaign-reference-obtain ${collecting ? "is-collecting" : ""}`}><GameArt name="chest" />{t("campaign.obtain")}</Button>
      </section>

      <div className="campaign-reference-powers campaign-portrait-only">
        <img src={afkPowerBar.url} alt="" aria-hidden className="campaign-afk-art" />
        <span className="campaign-power-side is-left"><em>{t("campaign.your_power")}:</em><strong>{compact(myPower)}</strong></span>
        <PveStageIntel className="campaign-power-gap" enemies={enemies} enemyPower={enemyPower} playerPower={myPower} reward={isCur ? t("campaign.win_rewards", { gold: compact(rew.gold), exp: compact(rew.exp), d: rew.diamonds }) : undefined} />
        <span className="campaign-power-side is-right"><em>{t("campaign.enemy")}:</em><strong>{compact(enemyPower)}</strong></span>
      </div>
      <section key={sel} className="campaign-reference-details animate-fade-in">
        <img src={afkArena.url} alt="" aria-hidden className="campaign-portrait-arena-bg campaign-portrait-only" />
        <div className="campaign-idle-scene" aria-label={t("campaign.power_vs", { a: compact(myPower), b: compact(enemyPower) })}>
          {(now === 0 ? [] : battleTeam().slice(0, 2)).map((h,i)=><AfkPreviewUnit key={h.id} hero={h} side="ally" index={i}/>)}
          {enemies.slice(0,3).map((h,i)=><AfkPreviewUnit key={`${h.id}-${i}`} hero={h} side="enemy" index={i}/>)}
          <span className="campaign-idle-slash" />
        </div>
        <img src={afkArenaFrame.url} alt="" aria-hidden className="campaign-afk-frame-img" />
      </section>
      <button onClick={fight} className="reference-hotspot campaign-reference-accelerate" aria-label={t("campaign.accelerate")}><span>{t("campaign.accelerate")}</span></button>

      <section className="campaign-afk-idle-rewards" aria-label={t("campaign.idle_rewards")}>
        <img src={afkRewardsPanel.url} alt="" aria-hidden className="campaign-afk-art" />
        <h2>{t("campaign.idle_rewards")}</h2>
        <div className="campaign-afk-idle-grid"><Reward art="gold" value={compact(idle.gold)} label={t("campaign.acc_gold")} /><Reward art="exp" value={compact(idle.exp)} label={t("campaign.acc_exp")} /><Reward art="diamond" value={String(idle.diamonds)} label={t("campaign.acc_diamonds")} /></div>
      </section>
      <div className="campaign-action-bar">
        <Button variant="ghost" onClick={() => setMissions(true)} className="integrated-art-button campaign-reference-main-action is-rewards"><img src={afkActionTab.url} alt="" aria-hidden className="campaign-afk-art" /><img src={giftArt.url} alt="" className="campaign-bar-art" /><span>{t("campaign.stage_prize")}</span></Button>
        <Button variant="ghost" asChild className="integrated-art-button campaign-reference-main-action is-heroes"><Link to="/formation"><img src={afkActionTab.url} alt="" aria-hidden className="campaign-afk-art" /><img src={shieldArt.url} alt="" className="campaign-bar-art" /><span>{t("campaign.hero")}</span></Link></Button>
        <Button variant="ghost" onClick={openPick} className="integrated-art-button campaign-reference-main-action is-battle"><img src={afkBattleMedallion.url} alt="" aria-hidden className="campaign-afk-art" /><span>{isCur ? t("campaign.battle") : sel < g.stage ? t("campaign.past") : t("campaign.locked")}</span></Button>
        <Button variant="ghost" onClick={() => setStagePage((p) => p === 0 ? 1 : 0)} className="integrated-art-button campaign-reference-main-action is-map"><img src={afkActionTab.url} alt="" aria-hidden className="campaign-afk-art" /><img src={pinArt.url} alt="" className="campaign-bar-art" /><span>{t("campaign.map")}</span></Button>
        <Button variant="ghost" onClick={collect} className="integrated-art-button campaign-reference-main-action is-afk" title={t("campaign.rate", { gold: compact(rate.gold), exp: compact(rate.exp) })}><img src={afkActionTab.url} alt="" aria-hidden className="campaign-afk-art" /><img src={bagArt.url} alt="" className="campaign-bar-art" /><span>{t("campaign.earnings")}</span>{fill > 0 && idle.gold > 0 && <em className="campaign-bar-dot" aria-label={t("campaign.earnings_ready")} />}</Button>
      </div>
      {picking && <BattleFormationModal onClose={() => setPicking(false)} onFight={fight} enemies={enemies} />}
      {msg && <p className="campaign-reference-message">{msg}</p>}

      <nav className="campaign-reference-nav" aria-label={t("campaign.stages")}>
        {visibleStages.map((s, i) => {
          const state: StageState = s < g.stage ? "done" : s === g.stage ? "cur" : "lock";
          return <StageNode key={s} s={s} state={state} selected={s === sel} next={s === g.stage + 1} onSelect={() => selectStage(s, state)} x={NODE_X[i] ?? 26.6} config={difficulty} />;
        })}
      </nav>

      {advisor && <AdvisorPanel stage={sel} onClose={() => setAdvisor(false)} onApply={(f) => { saveFormation(f); force((x) => x + 1); setMsg(t("campaign.advice_applied")); }} />}
      {missions && <MissionsPanel onClose={() => setMissions(false)} />}
      {guildWar && <GuildWarPanel onClose={() => setGuildWar(false)} onChallenge={challengeGuild} />}
      {battle && <BattleView setup={battle} overlay={result?.win ? <VictoryScreen stage={stageLabel(Math.max(1, g.stage - (result.r ? 1 : 0)))} rewards={result.r} damage={result.summary.allyDamage} onClose={() => { setResult(null); setBattle(null); }} /> : null} onEnd={(win, summary) => {
        if (!win) setBattle(null);
        if (verified) { setResult({ win, summary, ...(verified.rewards ? { r: verified.rewards } : {}) }); }
        else if (battleGuild) { actions.guildBattle(win, battleGuild); setResult({ win, summary }); }
        else { setResult({ win, summary, ...(win ? { r: actions.winStage() } : {}) }); if (!win) actions.lose(); }
      }} />}
      {result && !result.win && <Modal title={t("battle.defeat")} onClose={() => setResult(null)}>
        <div className="mb-3 rounded-xl border border-gold-deep/50 bg-panel p-3 text-center text-ink"><p className="text-[10px] uppercase tracking-widest text-ink-dim">{t("battle.team_damage")}</p><p className="font-display text-2xl font-black text-gold-soft">{compact(result.summary.allyDamage)}</p><p className="text-[10px] text-ink-dim">{t("battle.damage_taken")} · {compact(result.summary.enemyDamage)}</p></div>
        <div className="mb-3 space-y-1">{result.summary.heroes.map((hero) => <div key={hero.id} className="flex items-center gap-2 rounded-lg bg-panel px-2 py-1 text-ink"><img src={hero.portrait} alt={hero.name} className="h-8 w-8 rounded-md object-contain" /><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{hero.name}</p><p className="text-[9px] text-ink-dim">{uiT("temple.atk")}{compact(hero.attack)} · DEF {compact(hero.defense)}</p></div><b className="text-xs text-gold-soft">{compact(hero.damage)}</b></div>)}</div>
        {result.r ? <p className="text-center text-sm font-bold">{t("campaign.win_rewards", { gold: compact(result.r.gold), exp: compact(result.r.exp), d: result.r.diamonds })}</p> : !result.win ? <p className="text-sm">{t("battle.defeat_tip")}</p> : null}
      </Modal>}
    </LandscapeStage>
  );
}
