import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ALL_HEROES, type HeroDef } from "@/game/heroes";
import { HeroCard } from "./HeroCard";
import { HeroDetails } from "./HeroDetails";
import { ScreenShell } from "./ScreenShell";

export function HeroesScreen() {
  const [sel, setSel] = useState<HeroDef | null>(null);
  return (
    <ScreenShell title={`Heroes ${ALL_HEROES.length}`} right={<Link to="/formation" className="bg-gold-gradient rounded-full px-3 py-1 font-display text-xs font-bold text-panel-strong">Formation</Link>}>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
        {ALL_HEROES.map((h) => <HeroCard key={h.id} hero={h} onClick={() => setSel(h)} />)}
      </div>
      {sel && <HeroDetails hero={sel} onClose={() => setSel(null)} />}
    </ScreenShell>
  );
}
