import { useI18n as useInterfaceLanguage } from "@/i18n";
import { ElementIcon } from "./ElementIcon";
import { power, type HeroDef } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { HeroStars } from "./HeroStars";
import { compact } from "@/lib/format";
import { rarityVars } from "./RarityBadge";
import { fxColor } from "./battle/arenaLayout";
import { ClassMark } from "./ClassBadge";
import { officialClass } from "@/game/core/classCatalog";
import { useClassTuning } from "@/game/core/classTuningClient";

export function HeroCard({ hero: base, onClick, dim, selected }: { hero: HeroDef; onClick?: () => void; dim?: boolean; selected?: boolean }) {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const tuning = useClassTuning();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  const rarity = currentRarity(base.rarity, g.ascend?.[base.id] ?? 0);
  const cfg = RARITY[rarity];
  const starAscension = g.starAscend?.[base.id] ?? 0;
  return (
    <button
      onClick={onClick}
      data-rarity={rarity}
      aria-label={`${hero.name}, ${cfg.label}, ${uiT("temple.level",{n:hero.level}).toLocaleLowerCase()}, ${uiT("hd.power",{n:compact(power(hero))}).toLocaleLowerCase()}`}
      style={rarityVars(rarity)}
      className={`reference-hero-card group relative aspect-square text-left transition active:scale-95 ${selected ? "-translate-y-[3%] scale-105" : ""} ${dim ? "opacity-40" : ""}`}
    >
      <span className="relative block h-full w-full overflow-hidden rounded-[9%] bg-panel [container-type:inline-size]">
        {hero.portraitAsset ? <img src={hero.portraitAsset} alt={hero.name} loading="lazy" className="h-full w-full object-contain" /> : <span role="img" aria-label={`${hero.name}: arte pendente`} className="grid h-full place-items-center p-2 text-center font-display text-[10px] text-ink-dim">{uiT("ui.art_pending")}</span>}
        {cfg.sheen && <span aria-hidden className="animate-rarity-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-gold-soft/40 to-transparent" />}
        <ElementIcon element={hero.element} className="absolute left-[3%] top-[3%] z-10 h-[16%] w-[16%]" />
        <ClassMark role={officialClass(hero, tuning)} className="class-card-mark" />
        <span className="reference-level absolute right-[3%] top-[3%] rounded-full px-[4%] font-ui text-[7cqw] font-black leading-[1.5] text-ink">{hero.level}</span>
        {base.universe !== "black-clover" && <span className="hero-original-name">{hero.name}</span>}
        <HeroStars baseStars={base.stars} ascension={starAscension} className="absolute inset-x-0 bottom-[2%] font-ui text-[6cqw]" />
      </span>
    </button>
  );
}
