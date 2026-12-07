import { useI18n as useInterfaceLanguage } from "@/i18n";
import { power, type HeroDef } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { compact } from "@/lib/format";
import { HeroCompactCard } from "./HeroPresentation";

export function HeroCard({ hero: base, onClick, dim, selected }: { hero: HeroDef; onClick?: () => void; dim?: boolean; selected?: boolean }) {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  const rarity = currentRarity(base.rarity, g.ascend?.[base.id] ?? 0);
  const cfg = RARITY[rarity];
  const starAscension = g.starAscend?.[base.id] ?? 0;
  return (
    <HeroCompactCard hero={base} ascension={g.ascend?.[base.id] ?? 0} starAscension={starAscension}
      portraitSrc={base.full_body_image ?? base.portraitAsset}
      onSelect={onClick} selected={selected ?? false} dim={dim}
      ariaLabel={`${hero.name}, ${cfg.label}, ${uiT("temple.level",{n:hero.level}).toLocaleLowerCase()}, ${uiT("hd.power",{n:compact(power(hero))}).toLocaleLowerCase()}`} />
  );
}
