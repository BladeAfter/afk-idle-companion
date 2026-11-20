import { useEffect, useState } from "react";
import { STAGES_PER_CHAPTER, STAGE_ENERGY_COST, enemyScale, idleRatePerMin, stageLabel, stageRewards } from "@/game/core/economy";
import { actions, battleTeam, teamPower, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import { power } from "@/game/heroes";
import { BattleView, type BattleSetup } from "./BattleView";
import { GoldBtn, Modal, Row } from "./Modal";
import { ScreenShell } from "./ScreenShell";

const fmt = (n: number) => Math.floor(n).toLocaleString("en-US");

export function CampaignScreen() {
  const g = useGame();
  const [, force] = useState(0);
  const [battle, setBattle] = useState<BattleSetup | null>(null);
  const [result, setResult] = useState<null | { win: boolean; r?: ReturnType<typeof stageRewards> }>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { const t = setInterval(() => { actions.tick(); force((x) => x + 1); }, 1000); return () => clearInterval(t); }, []);

  const chapter = Math.floor((g.stage - 1) / STAGES_PER_CHAPTER);
  const enemies = enemyTeam(g.stage);
  const enemyPower = Math.round(enemies.reduce((s, h) => s + power(h), 0) * enemyScale(g.stage));
  const idle = actions.pendingIdle(); const rate = idleRatePerMin(g.stage);

  const fight = () => {
    if (!actions.spendEnergy(STAGE_ENERGY_COST)) { setMsg("Energia insuficiente"); return; }
    setMsg(null);
    setBattle({ allies: battleTeam(), enemies, enemyScale: enemyScale(g.stage), seed: g.stage * 31 + g.stats.battles, title: `Stage ${stageLabel(g.stage)}` });
  };

  return (
    <ScreenShell title={`Campaign · Ch.${chapter + 1}`} right={<span className="text-xs font-bold text-gold-soft">⚡ {g.energy} · 💰 {fmt(g.gold)}</span>}>
      <div className="game-frame mb-3 rounded-2xl p-3">
        <p className="mb-1 font-display text-sm text-gold-soft">AFK Rewards</p>
        <p className="mb-2 text-xs text-ink-dim">Por minuto: 💰 {fmt(rate.gold)} · ✨ {fmt(rate.exp)} — máx. 12h</p>
        <div className="flex items-center gap-3">
          <div className="animate-float text-4xl">🎁</div>
          <div className="flex-1 text-sm">💰 {fmt(idle.gold)}<br />✨ {fmt(idle.exp)} · 💎 {idle.diamonds}</div>
          <GoldBtn onClick={() => { const l = actions.claimIdle(); setMsg(`+${fmt(l.gold)} ouro coletado`); }}>Coletar</GoldBtn>
        </div>
      </div>

      <div className="game-frame mb-3 rounded-2xl p-3">
        <div className="relative mb-3 grid grid-cols-5 gap-2">
          {Array.from({ length: STAGES_PER_CHAPTER }, (_, i) => {
            const s = chapter * STAGES_PER_CHAPTER + i + 1;
            const state = s < g.stage ? "done" : s === g.stage ? "cur" : "lock";
            return (
              <div key={s} className={`flex aspect-square items-center justify-center rounded-full border-2 font-display text-xs font-bold ${state === "done" ? "border-gold bg-gold-gradient text-panel-strong" : state === "cur" ? "animate-pulse-glow border-gold-soft bg-panel text-gold-soft glow-gold" : "border-gold-deep/40 bg-panel text-ink-dim/50"}`}>
                {state === "done" ? "✓" : stageLabel(s)}
              </div>
            );
          })}
        </div>
        <Row><span className="flex-1 text-sm">Fase {stageLabel(g.stage)}<br /><span className="text-[10px] text-ink-dim">Seu poder ⚔ {fmt(teamPower())} · Inimigo ⚔ {fmt(enemyPower)}</span></span></Row>
        <div className="mb-3 flex gap-1">
          {enemies.map((h) => <img key={h.id} src={h.portraitAsset} alt={h.name} className="h-12 w-12 rounded-full border-2 border-alert object-cover object-[50%_30%] hue-rotate-180 saturate-50" />)}
        </div>
        <p className="mb-2 text-xs text-ink-dim">Recompensa: 💰 {fmt(stageRewards(g.stage).gold)} · 💎 {stageRewards(g.stage).diamonds}</p>
        <button onClick={fight} className="bg-gold-gradient w-full rounded-xl py-3 font-display text-lg font-bold uppercase tracking-widest text-panel-strong active:scale-95">Batalhar · ⚡{STAGE_ENERGY_COST}</button>
        {msg && <p className="mt-2 text-center text-xs text-gold-soft">{msg}</p>}
      </div>

      {battle && <BattleView setup={battle} onEnd={(win) => { setBattle(null); setResult({ win, ...(win ? { r: actions.winStage() } : {}) }); if (!win) actions.lose(); }} />}
      {result && (
        <Modal title={result.win ? "Vitória!" : "Derrota"} onClose={() => setResult(null)}>
          {result.r ? <p className="text-sm">💰 +{fmt(result.r.gold)} · ✨ +{fmt(result.r.exp)} · 💎 +{result.r.diamonds}</p>
            : <p className="text-sm text-ink-dim">Evolua seus heróis (Heroes → Upgrade) ou mude a formação e tente de novo.</p>}
        </Modal>
      )}
    </ScreenShell>
  );
}
