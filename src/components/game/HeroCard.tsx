import { power, type HeroDef } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { compact } from "@/lib/format";
import { Swords } from "lucide-react";
import { ElementIcon, RarityBadge, rarityVars } from "./RarityBadge";

export function HeroCard({ hero: base, onClick, dim, selected }: { hero: HeroDef; onClick?: () => void; dim?: boolean; selected?: boolean }) {
  const g = useGame();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  const rarity = currentRarity(base.rarity, g.ascend?.[base.id] ?? 0);
  const cfg = RARITY[rarity];
  return (
    <button
      onClick={onClick}
      data-rarity={rarity}
      style={rarityVars(rarity)}
      className={`rarity-frame group relative overflow-hidden rounded-lg text-left transition active:scale-95 ${cfg.animation} ${selected ? "scale-105" : ""} ${dim ? "opacity-40" : ""}`}
    >
      <div className="relative aspect-[10/7] overflow-hidden bg-panel">
        {hero.portraitAsset ? (
          <img src={hero.portraitAsset} alt={hero.name} loading="lazy" className="h-full w-full object-contain" />
        ) : (
          <span role="img" aria-label={`${hero.name}: arte pendente`} className="grid h-full place-items-center p-2 text-center font-display text-[10px] text-ink-dim">Arte pendente</span>
        )}
        {cfg.sheen && <span aria-hidden className="animate-rarity-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-gold-soft/40 to-transparent" />}
        {cfg.particles && <span aria-hidden className="rarity-particles pointer-events-none absolute inset-0" />}
        <RarityBadge rarity={rarity} className="absolute left-0.5 top-0.5" />
        <span className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full border bg-panel-strong/85" style={{ borderColor: cfg.accent, color: cfg.accent }} title={hero.element}><ElementIcon element={hero.element} /></span>
        <span className="absolute bottom-0.5 left-0.5 rounded-sm bg-panel-strong/85 px-1 font-ui text-[9px] font-black leading-tight text-ink">Lv.{hero.level}</span>
      </div>
      <div className="border-t px-1 pb-0.5 pt-0.5 text-center" style={{ borderColor: cfg.color }}>
        <p className="truncate font-display text-[10px] font-bold leading-3 text-ink">{hero.name}</p>
        <p className="text-[9px] leading-3" style={{ color: cfg.color }} aria-label={`${cfg.stars} estrelas`}>{"★".repeat(cfg.stars)}</p>
        <p className="flex items-center justify-center gap-1 font-ui text-[10px] font-black tabular-nums leading-3 text-gold-soft"><Swords aria-hidden className="h-2.5 w-2.5" />{compact(power(hero))}</p>
      </div>
    </button>
  );
}
