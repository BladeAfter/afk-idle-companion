import { power, type HeroDef } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";

const compact = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? (n / 1e3).toFixed(1) + "K" : n.toLocaleString("en-US"));

export function HeroCard({ hero: base, onClick, dim }: { hero: HeroDef; onClick?: () => void; dim?: boolean }) {
  const g = useGame();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  return (
    <button onClick={onClick} className={`game-frame group relative overflow-hidden rounded-lg text-left transition active:scale-95 ${dim ? "opacity-40" : ""}`}>
      <img src={hero.portraitAsset} alt={hero.name} loading="lazy" className="aspect-[6/5] w-full object-cover" />
      <span className="absolute bottom-[22%] left-1 rounded-sm bg-panel-strong/85 px-1 font-ui text-[9px] font-black leading-tight text-gold-soft ring-1 ring-gold-deep/70">Lv.{hero.level}</span>
      <div className="flex items-center justify-center gap-1 border-t border-gold-deep/60 bg-panel-strong/90 py-0.5 font-ui text-[10px] font-black tabular-nums tracking-wide text-gold-soft">
        <span className="text-gold">⚔</span>{compact(power(hero))}
      </div>
    </button>
  );
}
