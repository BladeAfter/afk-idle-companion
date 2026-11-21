import { power, type HeroDef } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { HeroStars } from "./HeroStars";
import { compact } from "@/lib/format";
import { rarityVars } from "./RarityBadge";
import { fxColor } from "./battle/arenaLayout";

export function HeroCard({ hero: base, onClick, dim, selected }: { hero: HeroDef; onClick?: () => void; dim?: boolean; selected?: boolean }) {
  const g = useGame();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  const rarity = currentRarity(base.rarity, g.ascend?.[base.id] ?? 0);
  const cfg = RARITY[rarity];
  const starAscension = g.starAscend?.[base.id] ?? 0;
  return (
    <button
      onClick={onClick}
      data-rarity={rarity}
      aria-label={`${hero.name}, ${cfg.label}, nível ${hero.level}, poder ${compact(power(hero))}`}
      style={rarityVars(rarity)}
      className={`reference-hero-card group relative aspect-square text-left transition active:scale-95 ${selected ? "-translate-y-[3%] scale-105" : ""} ${dim ? "opacity-40" : ""}`}
    >
      <span className="relative block h-full w-full overflow-hidden rounded-[9%] bg-panel [container-type:inline-size]">
        {hero.portraitAsset ? <img src={hero.portraitAsset} alt={hero.name} loading="lazy" className="h-full w-full object-contain" /> : <span role="img" aria-label={`${hero.name}: arte pendente`} className="grid h-full place-items-center p-2 text-center font-display text-[10px] text-ink-dim">Arte pendente</span>}
        {cfg.sheen && <span aria-hidden className="animate-rarity-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-gold-soft/40 to-transparent" />}
        <span className="hero-element-badge absolute left-[3%] top-[3%]" style={{ background: fxColor(hero.element) }} aria-label={`Elemento ${hero.element}`}>{hero.element.charAt(0)}</span>
        <span className="reference-level absolute right-[3%] top-[3%] rounded-full px-[4%] font-ui text-[7cqw] font-black leading-[1.5] text-ink">{hero.level}</span>
        {base.universe !== "black-clover" && <span className="hero-original-name">{hero.name}</span>}
        <HeroStars baseStars={base.stars} ascension={starAscension} className="absolute inset-x-0 bottom-[2%] font-ui text-[6cqw]" />
      </span>
    </button>
  );
}
