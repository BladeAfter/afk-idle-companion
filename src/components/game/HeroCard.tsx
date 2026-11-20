import { power, type HeroDef } from "@/game/heroes";

export function HeroCard({ hero, onClick, dim }: { hero: HeroDef; onClick?: () => void; dim?: boolean }) {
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
