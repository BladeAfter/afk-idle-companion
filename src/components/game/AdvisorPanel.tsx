import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ALL_HEROES, heroById } from "@/game/heroes";
import { battleTeam, scaledHero, useGame } from "@/game/core/store";
import { makeUnit } from "@/game/core/battle";
import { stageLabel } from "@/game/core/economy";
import { progressionEnemyScale, progressionEnemyTeam } from "@/game/core/bossEncounters";
import { DEFAULT_PVE_DIFFICULTY, type PveDifficultyConfig } from "@/game/core/difficulty";
import { usePveDifficulty } from "@/game/core/difficultyClient";
import { combatClass } from "@/game/core/heroClasses";

/** Describes a campaign stage's enemy lineup (real scaled stats) for the model. */
function stageOpponent(stage: number, difficulty: PveDifficultyConfig = DEFAULT_PVE_DIFFICULTY) {
  const list = progressionEnemyTeam(stage, "campaign", difficulty).map((h, i) => {
    const u = makeUnit(h, "enemy", i, progressionEnemyScale(stage, "campaign", difficulty));
    return `${i < 2 ? "frente" : "trás"}: ${h.name} (${h.element}, ${combatClass(h)}) HP ${u.maxHp} ATK ${u.atk} DEF ${u.def} SPD ${u.spd}`;
  });
  return `Fase ${stageLabel(stage)} — ${list.join("; ")}`.slice(0, 300);
}
import { recommendFormation, type AdvisorResult } from "@/lib/advisor.functions";
import type { Formation } from "@/game/heroes/formation";
import { GameArt } from "./GameArt";
import { LOCALES, useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { ownedHeroes } from "@/game/core/heroOwnership";

export function AdvisorPanel({ onApply, onClose, stage: initialStage }: { onApply: (f: Formation) => void; onClose: () => void; stage?: number }) {
  const g = useGame();
  const difficulty = usePveDifficulty();
  const [stage, setStage] = useState<number | undefined>(initialStage);
  const ask = useServerFn(recommendFormation);
  const { t, locale } = useI18n();
  const [picked, setPicked] = useState<string[]>(() => (initialStage ? battleTeam().map((h) => h.id) : []));
  const [opponent, setOpponent] = useState(initialStage ? stageOpponent(initialStage) : "");
  const [objective, setObjective] = useState(initialStage ? t("advisor.objective_stage", { s: stageLabel(initialStage) }) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<AdvisorResult | null>(null);
  useEffect(() => { if (stage !== undefined) setOpponent(stageOpponent(stage, difficulty)); }, [difficulty, stage]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const run = async () => {
    setBusy(true); setErr(null); setRes(null);
    const heroes = (picked.length ? picked : ownedHeroes(g).map((h) => h.id)).map((id) => {
      const h = scaledHero(heroById(id)!);
      const sk = (k: string) => h.skills.find((s) => s.kind === k)?.description ?? "";
      return { id: h.id, name: h.name, element: h.element, role: h.class, level: h.level, hp: h.maxHp, atk: h.attack, def: h.defense, spd: h.speed, skill: sk("skill"), ultimate: sk("ultimate") };
    });
    try {
      const r = await ask({ data: { heroes, opponent, objective, language: LOCALES.find((l) => l.code === locale)?.name } });
      if ("error" in r) setErr(serverMessage(t, r.error)); else setRes(r);
    } catch { setErr(t("advisor.failed")); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-panel-strong/80 p-3 sm:items-center" onClick={onClose}>
      <div className="game-frame max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-gold-gradient flex items-center gap-2 font-display text-lg font-bold"><GameArt name="oracle" className="h-10 w-10" />{t("advisor.title")}</h2>
          <button onClick={onClose} aria-label={t("common.close")} className="game-frame rounded-full px-2.5 py-1 font-display text-[10px] font-bold text-gold-soft">{t("common.close")}</button>
        </div>
        <p className="text-[11px] text-ink-dim">{t("advisor.intro")}</p>
        {stage !== undefined && (
          <label className="flex items-center gap-2 text-xs text-ink-dim">{t("advisor.stage")}
            <select value={stage} onChange={(e) => { const s = Number(e.target.value); setStage(s); setOpponent(stageOpponent(s, difficulty)); setObjective(t("advisor.objective_stage", { s: stageLabel(s) })); setRes(null); }} className="flex-1 rounded-lg bg-panel px-2 py-1.5 text-sm text-ink">
              {Array.from({ length: g.stage }, (_, i) => i + 1).reverse().map((s) => <option key={s} value={s}>{stageLabel(s)}</option>)}
            </select>
          </label>
        )}
        <div className="grid grid-cols-5 gap-1.5">
          {ownedHeroes(g).map((h) => (
            <button key={h.id} onClick={() => toggle(h.id)} className={`overflow-hidden rounded-md border-2 ${picked.includes(h.id) ? "border-gold glow-gold" : "border-transparent opacity-60"}`}>
              <img src={h.portraitAsset} alt={h.name} className="aspect-[3/4] w-full object-contain p-1" />
            </button>
          ))}
        </div>
        <input value={opponent} onChange={(e) => setOpponent(e.target.value)} maxLength={300} placeholder={t("advisor.opponent_ph")} className="w-full rounded-lg bg-panel px-3 py-2 text-sm text-ink outline-none ring-gold/40 focus:ring-2" />
        <input value={objective} onChange={(e) => setObjective(e.target.value)} maxLength={300} placeholder={t("advisor.objective_ph")} className="w-full rounded-lg bg-panel px-3 py-2 text-sm text-ink outline-none ring-gold/40 focus:ring-2" />
        <button disabled={busy || !ownedHeroes(g).length || !opponent.trim() || !objective.trim()} onClick={run} className="bg-gold-gradient w-full rounded-lg py-2 font-display text-sm font-bold uppercase text-panel-strong disabled:opacity-40">{busy ? t("advisor.analyzing") : t("advisor.recommend")}</button>
        {err && <p className="text-center text-xs text-destructive">{err}</p>}
        {res && (
          <div className="space-y-2 rounded-lg bg-panel p-3">
            <div className="flex gap-1">{res.formation.map((id, i) => <div key={id} className="flex-1 text-center"><img src={heroById(id)?.portraitAsset} alt="" className="rounded" /><div className="text-[9px] text-ink-dim">{i < 2 ? t("formation.front") : t("formation.back")}</div></div>)}</div>
            <p className="text-xs text-ink">{res.strategy}</p>
            <ul className="space-y-0.5 text-[11px] text-ink-dim">{res.reasons.map((r) => <li key={r.id}><b className="text-gold-soft">{heroById(r.id)?.name}:</b> {r.reason}</li>)}</ul>
            <button onClick={() => { const f: Formation = [0, 1, 2, 3, 4].map((i) => res.formation[i] ?? null); onApply(f); onClose(); }} className="bg-gold-gradient w-full rounded-lg py-2 font-display text-xs font-bold uppercase text-panel-strong">{t("advisor.apply")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
