import { useI18n as useInterfaceLanguage } from "@/i18n";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import forest from "@/assets/landscape/forest.webp.asset.json";
import map from "@/assets/landscape/map.webp.asset.json";
import battle from "@/assets/landscape/battle.webp.asset.json";
import summon from "@/assets/landscape/summon-no-circle.webp.asset.json";
import summonPortrait from "@/assets/landscape/summon-portrait.webp.asset.json";
import kingdom from "@/assets/landscape/home-reference.webp.asset.json";
import campaign from "@/assets/landscape/campaign-ai-bar-clean.webp.asset.json";
import formation from "@/assets/landscape/formation-no-guide.webp.asset.json";
import { useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { useGraphics } from "@/lib/graphics";
import { sceneUrl } from "@/lib/responsiveAssets";
import { GameArt } from "./GameArt";

const SCENES = { forest: forest.url, map: map.url, battle: battle.url, summon: summon.url, summonPortrait: summonPortrait.url, kingdom: kingdom.url, campaign: campaign.url, formation: formation.url } as const;

/** Vertical game stage shared across screens. */
export function LandscapeStage({ scene, portraitScene, stageClassName = "", title, label, back = false, resources = true, portrait = false, children }: {
  portrait?: boolean;
  portraitScene?: keyof typeof SCENES;
  stageClassName?: string;
  scene: keyof typeof SCENES;
  title?: string;
  label?: string;
  back?: boolean;
  resources?: boolean;
  children: ReactNode;
}) {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const { caps } = useGraphics();
  const resolveScene = (key: keyof typeof SCENES) => (key === "summonPortrait" ? sceneUrl("summon-portrait", caps) : SCENES[key]);
  const mainUrl = resolveScene(portrait && portraitScene ? portraitScene : scene);
  return (
    <div className="reference-viewport">
      {caps.animatedBackgrounds && <img src={mainUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />}
      <main className={`reference-stage${portrait ? " portrait-fill" : ""}${stageClassName ? ` ${stageClassName}` : ""}`} aria-label={label ?? title ?? "Aetherfall"}>
        {!(portrait && portraitScene) && <img src={resolveScene(scene)} alt="" aria-hidden className="landscape-stage-scene absolute inset-0 h-full w-full object-cover" />}
        {portraitScene && <img src={resolveScene(portraitScene)} alt="" aria-hidden className="portrait-stage-scene absolute inset-0 h-full w-full object-cover" />}
        {(title || resources) && (
          <header className="pointer-events-none absolute inset-x-[1.5%] top-[2%] z-40 flex h-[8%] items-center justify-between">
            <div className="pointer-events-auto flex min-w-0 items-center gap-[1cqw]">
              {back && <Link to="/" aria-label={uiT("common.back_home")} className="reference-circle-button grid h-[4.5cqw] w-[4.5cqw] place-items-center font-ui text-[3cqw] font-black leading-none">‹</Link>}
              {title && <h1 className="reference-title truncate font-display text-[1.8cqw] font-black">{title}</h1>}
            </div>
            {resources && (
              <div className="pointer-events-auto absolute left-1/2 flex h-full -translate-x-1/2 items-center gap-[1cqw]">
                <Resource art="gold" value={compact(g.gold)} />
                <Resource art="diamond" value={compact(g.diamonds)} />
                <Resource art="energy" value={String(g.energy)} />
              </div>
            )}
          </header>
        )}
        {children}
      </main>
    </div>
  );
}

function Resource({ art, value }: { art: "gold" | "diamond" | "energy"; value: string }) {
  return (
    <span className="reference-resource flex h-full min-w-[10cqw] items-center gap-[0.5cqw] rounded-full px-[1.2cqw] font-ui text-[1.25cqw] font-black tabular-nums">
      <GameArt name={art} className="h-[2.4cqw] w-[2.4cqw]" />{value}
    </span>
  );
}
