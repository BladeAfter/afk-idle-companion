import type { HeroDef } from "@/game/heroes";
import { getGraphicsCapabilities } from "@/lib/graphics";

/** Every image/rig a battle can show for these heroes: idle art, Saiyan forms and joint profiles. */
export function battleAssetList(heroes: HeroDef[]): { images: string[]; rigs: string[] } {
  const caps = getGraphicsCapabilities();
  const images = new Set<string>();
  const rigs = new Set<string>();
  for (const h of heroes) {
    if (caps.combatSpriteFx !== "none" && ["bc-asta", "bc-yuno", "bc-noelle", "bc-yami", "bc-magna", "bc-luck"].includes(h.id)) {
      images.add("/combat/assets/black-clover/vfx/signature-spells.png");
    }
    if (h.battleAsset) images.add(h.battleAsset);
    else images.add(h.portraitAsset);
    if (caps.complexHeroAnim && h.combatRig) rigs.add(h.combatRig);
    if (caps.complexHeroAnim && (h.sourceId === 106 || h.sourceId === 107)) {
      images.add(`/combat/units/form-${h.sourceId}-ssj.png`);
      rigs.add(`/combat/rigs/${h.sourceId}-ssj.json`);
    }
  }
  return { images: [...images], rigs: [...rigs] };
}

const loaded = new Map<string, Promise<void>>();
function loadImage(src: string): Promise<void> {
  let p = loaded.get(src);
  if (!p) {
    p = new Promise<void>((resolve) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => { void (im.decode?.() ?? Promise.resolve()).catch(() => undefined).then(() => resolve()); };
      im.onerror = () => { loaded.delete(src); resolve(); };
      im.src = src;
    });
    loaded.set(src, p);
  }
  return p;
}
function loadRig(src: string): Promise<void> {
  return fetch(src).then(() => undefined, () => undefined);
}

/** Resolves when every battle image is decoded (or failed), never later than `timeoutMs`. */
export function preloadBattleAssets(heroes: HeroDef[], timeoutMs = 9000): Promise<void> {
  const { images, rigs } = battleAssetList(heroes);
  const all = Promise.all([...images.map(loadImage), ...rigs.map(loadRig)]).then(() => undefined);
  return Promise.race([all, new Promise<void>((r) => setTimeout(r, timeoutMs))]);
}
