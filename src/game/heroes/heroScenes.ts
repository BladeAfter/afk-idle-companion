import { toElement, type ElementId } from "@/game/core/elements";
import fireBg from "@/assets/landscape/elements/fire.webp.asset.json";
import iceBg from "@/assets/landscape/elements/ice.webp.asset.json";
import natureBg from "@/assets/landscape/elements/nature.webp.asset.json";
import lightningBg from "@/assets/landscape/elements/lightning.webp.asset.json";
import lightBg from "@/assets/landscape/elements/light.webp.asset.json";
import darkBg from "@/assets/landscape/elements/dark.webp.asset.json";

/** Ambient particles drawn over a scene. */
export type SceneParticles = "embers" | "snow" | "leaves" | "sparks" | "motes" | "wisps";

/**
 * Full showcase environment for a hero on the details screen. Every scene image already paints its own
 * ground (lava rock, ice terrace, forest clearing, rune arena, celestial temple, shadow ruins), so heroes
 * stand directly on it — there is no shared pedestal.
 * Positions are % of the 20:9 stage: footX/footY = where the feet touch the painted ground.
 */
export interface HeroScene {
  sceneId: string;
  image: string;
  footX: number;
  footY: number;
  /** Hero height as % of the stage height. */
  height: number;
  /** Ambient light / ground glow colour (CSS colour). */
  light: string;
  particles: SceneParticles;
  /** Contact-shadow width as % of the stage width. */
  shadow: number;
}

export const ELEMENT_SCENES: Record<ElementId, HeroScene> = {
  fire: { sceneId: "volcanic-arena", image: fireBg.url, footX: 25, footY: 68, height: 50, light: "oklch(0.72 0.2 45)", particles: "embers", shadow: 15 },
  ice: { sceneId: "frozen-terrace", image: iceBg.url, footX: 27, footY: 72, height: 50, light: "oklch(0.85 0.1 230)", particles: "snow", shadow: 15 },
  nature: { sceneId: "forest-clearing", image: natureBg.url, footX: 25, footY: 66, height: 50, light: "oklch(0.82 0.17 140)", particles: "leaves", shadow: 14 },
  lightning: { sceneId: "storm-rune-arena", image: lightningBg.url, footX: 29, footY: 70, height: 50, light: "oklch(0.72 0.17 285)", particles: "sparks", shadow: 15 },
  light: { sceneId: "celestial-temple", image: lightBg.url, footX: 25, footY: 72, height: 50, light: "oklch(0.92 0.12 90)", particles: "motes", shadow: 15 },
  dark: { sceneId: "shadow-ruins", image: darkBg.url, footX: 30, footY: 68, height: 50, light: "oklch(0.6 0.22 305)", particles: "wisps", shadow: 15 },
};

/** Per-hero overrides (own scene, placement, scale, light). Heroes not listed use their element's scene. */
export const HERO_SCENE_OVERRIDES: Record<string, Partial<HeroScene>> = {
  gryphon: { height: 54, footY: 71 },
  atlas: { height: 52 },
};

export function heroScene(heroId: string, element: string): HeroScene {
  return { ...ELEMENT_SCENES[toElement(element)], ...HERO_SCENE_OVERRIDES[heroId] };
}
