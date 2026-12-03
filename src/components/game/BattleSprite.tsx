import { useI18n as useInterfaceLanguage } from "@/i18n";
import type { AnimState, HeroDef } from "@/game/heroes";
import { ImportedActor } from "./battle/ImportedActor";

/** Battle unit. Uses battleAsset / animation state asset when present; otherwise a clearly marked placeholder. */
export function BattleSprite({ hero, state = "idle" }: { hero: HeroDef; state?: AnimState }) {
  const {t:uiT}=useInterfaceLanguage();
  const src = hero.animationConfig.states[state] ?? hero.battleAsset;
  return (
    <div className="flex w-16 flex-col items-center gap-1" data-anim-state={state}>
      {src ? (
        hero.combatRig ? <ImportedActor hero={hero} state={state} /> : <img src={src} alt={hero.name} className="h-20 w-auto object-contain" />
      ) : (
        <div className="relative h-16 w-16 overflow-hidden rounded-full border-2 border-gold-deep" title={uiT("ui.art_pending")}>
          <img src={hero.portraitAsset} alt={hero.name} className="h-full w-full scale-[1.6] object-cover object-[50%_35%]" />
        </div>
      )}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-panel-strong"><div className="h-full w-full bg-energy" /></div>
      <span className="truncate text-[9px] text-ink-dim">{hero.name.split(" ")[0]}</span>
    </div>
  );
}
