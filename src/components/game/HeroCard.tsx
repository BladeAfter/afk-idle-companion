import { power, type HeroDef } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";

export function HeroCard({ hero: base, onClick, dim }: { hero: HeroDef; onClick?: () => void; dim?: boolean }) {
  const g = useGame();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  return (
    <button onClick={onClick} className={`game-frame group overflow-hidden rounded-xl text-left transition active:scale-95 ${dim ? "opacity-40" : ""}`}>
      <img src={hero.portraitAsset} alt={hero.name} loading="lazy" className="aspect-[6/5] w-full object-cover" />
      <div className="flex items-center justify-between px-2 py-1 text-[10px] text-ink-dim">
        <span>Lv.{hero.level} · {hero.class}</span>
        <span className="font-bold text-gold-soft">⚔ {power(hero).toLocaleString()}</span>
      </div>
    </button>
  );
}
