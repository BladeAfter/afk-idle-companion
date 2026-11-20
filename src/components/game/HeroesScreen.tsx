import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ALL_HEROES, power, type HeroDef, type Rarity } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";
import { RARITIES, RARITY, currentRarity, rarityRank } from "@/game/core/rarity";
import { HeroCard } from "./HeroCard";
import { HeroDetails } from "./HeroDetails";
import { ScreenShell } from "./ScreenShell";
import { rarityVars } from "./RarityBadge";

type Sort = "power" | "level" | "rarity" | "element";
const SORTS: [Sort, string][] = [["power", "Poder"], ["level", "Nível"], ["rarity", "Raridade"], ["element", "Elemento"]];

export function HeroesScreen() {
  const g = useGame();
  const [sel, setSel] = useState<HeroDef | null>(null);
  const [filter, setFilter] = useState<Rarity | "all">("all");
  const [sort, setSort] = useState<Sort>("rarity");
  const list = useMemo(() => {
    const rows = ALL_HEROES.map((h) => { const s = scaledHero(h, g.heroLevels[h.id] ?? 1); return { h, r: currentRarity(h.rarity, g.ascend?.[h.id] ?? 0), p: power(s), lv: s.level }; });
    return rows.filter((x) => filter === "all" || x.r === filter).sort((a, b) =>
      sort === "power" ? b.p - a.p : sort === "level" ? b.lv - a.lv || b.p - a.p : sort === "element" ? a.h.element.localeCompare(b.h.element) : rarityRank(b.r) - rarityRank(a.r) || b.p - a.p);
  }, [g, filter, sort]);
  const chip = "shrink-0 rounded-full border px-2.5 py-0.5 font-display text-[11px] font-bold transition";
  return (
    <ScreenShell title={`Heroes ${list.length}`} right={<Link to="/formation" className="bg-gold-gradient rounded-full px-3 py-1 font-display text-xs font-bold text-panel-strong">Formation</Link>}>
      <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
        <button onClick={() => setFilter("all")} className={`${chip} ${filter === "all" ? "border-gold bg-gold-gradient text-panel-strong" : "border-gold-deep/50 text-ink-dim"}`}>Todos</button>
        {RARITIES.map((r) => (
          <button key={r} onClick={() => setFilter(r)} style={rarityVars(r)} className={`${chip} border-[var(--r)] ${filter === r ? "rarity-badge text-panel-strong" : "text-[var(--r)]"}`}>{RARITY[r].label}</button>
        ))}
      </div>
      <div className="mb-3 flex items-center gap-1.5 text-[11px] text-ink-dim">
        Ordenar:
        {SORTS.map(([k, l]) => <button key={k} onClick={() => setSort(k)} className={`rounded-md px-2 py-0.5 font-bold ${sort === k ? "bg-panel text-gold-soft ring-1 ring-gold/60" : ""}`}>{l}</button>)}
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
        {list.map(({ h }) => <HeroCard key={h.id} hero={h} selected={sel?.id === h.id} onClick={() => setSel(h)} />)}
      </div>
      {list.length === 0 && <p className="mt-6 text-center text-sm text-ink-dim">Nenhum herói dessa raridade ainda.</p>}
      {sel && <HeroDetails hero={sel} onClose={() => setSel(null)} />}
    </ScreenShell>
  );
}
