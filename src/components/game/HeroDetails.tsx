import { useState } from "react";
import { power, type HeroDef } from "@/game/heroes";
import { actions, scaledHero, useGame } from "@/game/core/store";
import { UPGRADE_COST } from "@/game/core/economy";
import { useNavigate } from "@tanstack/react-router";

export function HeroDetails({ hero: base, onClose }: { hero: HeroDef; onClose: () => void }) {
  const [note, setNote] = useState<string | null>(null);
  const g = useGame();
  const navigate = useNavigate();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  const cost = UPGRADE_COST(hero.level);
  const act = (b: string) => {
    if (b === "Upgrade") setNote(actions.upgrade(hero.id) ? `Nível ${hero.level + 1}!` : "Ouro insuficiente");
    else if (b === "Formation") navigate({ to: "/formation" });
    else setNote(`${b}: em desenvolvimento.`);
  };
  const stats = [["HP", hero.maxHp], ["ATK", hero.attack], ["DEF", hero.defense], ["SPD", hero.speed]] as const;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-panel-strong/80 p-3 sm:items-center" onClick={onClose}>
      <div className="game-frame animate-fade-up max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="relative">
          <img src={hero.portraitAsset} alt={hero.name} className="w-full" />
          <button onClick={onClose} aria-label="Close" className="game-frame absolute right-2 top-2 h-8 w-8 rounded-full text-gold-soft">✕</button>
        </div>
        <div className="space-y-3 p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-gold-gradient font-display text-xl font-bold">{hero.name}</h2>
            <span className="font-display text-sm font-bold text-gold">{hero.rarity} · Lv.{hero.level}</span>
          </div>
          <p className="text-xs text-ink-dim">{hero.element} · {hero.class} · {"★".repeat(hero.stars)} · Power {power(hero).toLocaleString()}</p>
          <div className="grid grid-cols-4 gap-2">
            {stats.map(([k, v]) => (
              <div key={k} className="rounded-lg bg-panel p-2 text-center">
                <div className="text-[10px] text-ink-dim">{k}</div>
                <div className="font-bold text-gold-soft">{v.toLocaleString()}</div>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            {hero.skills.map((s) => (
              <div key={s.name} className="rounded-lg bg-panel px-3 py-2">
                <div className="text-sm font-bold text-ink">{s.name} <span className="text-[10px] uppercase text-arcane">{s.kind}</span></div>
                <div className="text-xs text-ink-dim">{s.description}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {["Upgrade", "Equipment", "Skills", "Formation"].map((b) => (
              <button key={b} onClick={() => act(b)} className="bg-gold-gradient rounded-lg py-2 font-display text-[10px] font-bold uppercase text-panel-strong active:scale-95">{b === "Upgrade" ? `Up · ${cost.toLocaleString()}` : b}</button>
            ))}
          </div>
          {note && <p className="text-center text-xs text-ink-dim">{note} · Ouro: {Math.floor(g.gold).toLocaleString()}</p>}
        </div>
      </div>
    </div>
  );
}
