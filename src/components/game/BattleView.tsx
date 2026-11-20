import { useEffect, useMemo, useState } from "react";
import type { HeroDef } from "@/game/heroes";
import { makeUnit, simulate } from "@/game/core/battle";

export interface BattleSetup { allies: HeroDef[]; enemies: HeroDef[]; enemyScale: number; seed: number; title: string }

export function BattleView({ setup, onEnd }: { setup: BattleSetup; onEnd: (win: boolean) => void }) {
  const result = useMemo(() => simulate(
    setup.allies.map((h, i) => makeUnit(h, "ally", i, 1)),
    setup.enemies.map((h, i) => makeUnit(h, "enemy", i, setup.enemyScale)), setup.seed), [setup]);
  const [step, setStep] = useState(0);
  const [speed, setSpeed] = useState(1);
  const done = step >= result.events.length;

  useEffect(() => {
    if (done) { const t = setTimeout(() => onEnd(result.win), 700); return () => clearTimeout(t); }
    const t = setTimeout(() => setStep((s) => s + 1), 420 / speed);
    return () => clearTimeout(t);
  }, [step, done, speed, result, onEnd]);

  const hp = new Map(result.units.map((u) => [u.uid, u.hp]));
  for (const e of result.events.slice(0, step)) hp.set(e.target, e.targetHp);
  const cur = result.events[step - 1];

  const Side = ({ side }: { side: "ally" | "enemy" }) => (
    <div className={`grid grid-cols-2 gap-x-3 gap-y-4 ${side === "enemy" ? "[direction:rtl]" : ""}`}>
      {[[2, 0], [3, 1], [4, -1]].map((row) => row.map((slot, j) => {
        const u = result.units.find((x) => x.side === side && x.slot === slot);
        if (!u) return <div key={`${slot}-${j}`} />;
        const h = hp.get(u.uid)!; const dead = h <= 0;
        const acting = cur?.attacker === u.uid; const hit = cur?.target === u.uid;
        return (
          <div key={u.uid} className={`relative flex w-16 flex-col items-center [direction:ltr] transition-all duration-200 ${dead ? "opacity-25 grayscale" : ""} ${acting ? (side === "ally" ? "translate-x-3 scale-110" : "-translate-x-3 scale-110") : ""}`} data-anim-state={dead ? "defeat" : acting ? cur!.kind : hit ? "hit" : "idle"}>
            <div className={`h-14 w-14 overflow-hidden rounded-full border-2 ${side === "ally" ? "border-azure" : "border-alert"} ${hit ? "animate-pulse" : ""} ${acting && cur!.kind === "ultimate" ? "glow-gold" : ""}`}>
              <img src={u.hero.portraitAsset} alt={u.hero.name} className={`h-full w-full scale-[1.6] object-cover object-[50%_35%] ${side === "enemy" ? "hue-rotate-180 saturate-50" : ""}`} />
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-panel-strong"><div className={`h-full transition-all ${side === "ally" ? "bg-energy" : "bg-alert"}`} style={{ width: `${(h / u.maxHp) * 100}%` }} /></div>
            {hit && <span key={step} className="animate-fade-up absolute -top-3 font-display text-sm font-bold text-gold-soft text-shadow-game">-{cur!.damage.toLocaleString()}</span>}
          </div>
        );
      }))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-panel-strong">
      <div className="flex items-center justify-between p-3">
        <span className="text-gold-gradient font-display font-bold">{setup.title}</span>
        <div className="flex gap-2">
          <button onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))} className="game-frame rounded-full px-3 py-1 font-display text-xs text-gold-soft">x{speed}</button>
          <button onClick={() => setStep(result.events.length)} className="game-frame rounded-full px-3 py-1 font-display text-xs text-gold-soft">Skip</button>
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center gap-6 px-2">
        <Side side="ally" /><span className="font-display text-2xl text-gold">VS</span><Side side="enemy" />
      </div>
      <p className="h-10 text-center text-xs text-ink-dim">{cur ? `${cur.kind === "ultimate" ? "⚡ ULTIMATE! " : cur.kind === "skill" ? "✦ Skill · " : ""}${result.units.find((u) => u.uid === cur.attacker)?.hero.name} → ${cur.damage.toLocaleString()}` : "Battle start!"}</p>
      {done && <div className="animate-fade-up absolute inset-x-0 top-1/3 text-center font-display text-4xl font-bold text-gold-gradient">{result.win ? "VICTORY" : "DEFEAT"}</div>}
    </div>
  );
}
