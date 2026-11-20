import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ALL_HEROES, heroById } from "@/game/heroes";
import { scaledHero } from "@/game/core/store";
import { recommendFormation, type AdvisorResult } from "@/lib/advisor.functions";
import type { Formation } from "@/game/heroes/formation";

export function AdvisorPanel({ onApply, onClose }: { onApply: (f: Formation) => void; onClose: () => void }) {
  const ask = useServerFn(recommendFormation);
  const [picked, setPicked] = useState<string[]>([]);
  const [opponent, setOpponent] = useState("");
  const [objective, setObjective] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<AdvisorResult | null>(null);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const run = async () => {
    setBusy(true); setErr(null); setRes(null);
    const heroes = (picked.length ? picked : ALL_HEROES.map((h) => h.id)).map((id) => {
      const h = scaledHero(heroById(id)!);
      const sk = (k: string) => h.skills.find((s) => s.kind === k)?.description ?? "";
      return { id: h.id, name: h.name, element: h.element, role: h.class, level: h.level, hp: h.maxHp, atk: h.attack, def: h.defense, spd: h.speed, skill: sk("skill"), ultimate: sk("ultimate") };
    });
    try {
      const r = await ask({ data: { heroes, opponent, objective } });
      if ("error" in r) setErr(r.error); else setRes(r);
    } catch { setErr("Não foi possível falar com o conselheiro."); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-panel-strong/80 p-3 sm:items-center" onClick={onClose}>
      <div className="game-frame max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-gold-gradient font-display text-lg font-bold">🔮 Conselheiro de Batalha</h2>
          <button onClick={onClose} aria-label="Fechar" className="text-gold-soft">✕</button>
        </div>
        <p className="text-[11px] text-ink-dim">Escolha os heróis (ou nenhum para usar todos), descreva o oponente e o objetivo.</p>
        <div className="grid grid-cols-5 gap-1.5">
          {ALL_HEROES.map((h) => (
            <button key={h.id} onClick={() => toggle(h.id)} className={`overflow-hidden rounded-md border-2 ${picked.includes(h.id) ? "border-gold glow-gold" : "border-transparent opacity-60"}`}>
              <img src={h.portraitAsset} alt={h.name} className="aspect-[3/4] w-full object-cover" />
            </button>
          ))}
        </div>
        <input value={opponent} onChange={(e) => setOpponent(e.target.value)} maxLength={300} placeholder="Oponente (ex.: chefe de fogo com muita DEF)" className="w-full rounded-lg bg-panel px-3 py-2 text-sm text-ink outline-none ring-gold/40 focus:ring-2" />
        <input value={objective} onChange={(e) => setObjective(e.target.value)} maxLength={300} placeholder="Objetivo (ex.: vencer rápido, sobreviver)" className="w-full rounded-lg bg-panel px-3 py-2 text-sm text-ink outline-none ring-gold/40 focus:ring-2" />
        <button disabled={busy || !opponent.trim() || !objective.trim()} onClick={run} className="bg-gold-gradient w-full rounded-lg py-2 font-display text-sm font-bold uppercase text-panel-strong disabled:opacity-40">{busy ? "Analisando…" : "Recomendar"}</button>
        {err && <p className="text-center text-xs text-destructive">{err}</p>}
        {res && (
          <div className="space-y-2 rounded-lg bg-panel p-3">
            <div className="flex gap-1">{res.formation.map((id, i) => <div key={id} className="flex-1 text-center"><img src={heroById(id)?.portraitAsset} alt="" className="rounded" /><div className="text-[9px] text-ink-dim">{i < 2 ? "Frente" : "Trás"}</div></div>)}</div>
            <p className="text-xs text-ink">{res.strategy}</p>
            <ul className="space-y-0.5 text-[11px] text-ink-dim">{res.reasons.map((r) => <li key={r.id}><b className="text-gold-soft">{heroById(r.id)?.name}:</b> {r.reason}</li>)}</ul>
            <button onClick={() => { const f: Formation = [0, 1, 2, 3, 4].map((i) => res.formation[i] ?? null); onApply(f); onClose(); }} className="bg-gold-gradient w-full rounded-lg py-2 font-display text-xs font-bold uppercase text-panel-strong">Aplicar formação</button>
          </div>
        )}
      </div>
    </div>
  );
}
