import homeHigh from "@/assets/landscape/home-vertical-clean.webp.asset.json";
import home720 from "@/assets/optimized/home-vertical-720.webp.asset.json";
import home480 from "@/assets/optimized/home-vertical-480.webp.asset.json";
import splashVHigh from "@/assets/loading/splash-vertical.webp.asset.json";
import splashV720 from "@/assets/optimized/splash-vertical-720.webp.asset.json";
import splashV480 from "@/assets/optimized/splash-vertical-480.webp.asset.json";
import splashDHigh from "@/assets/loading/splash-desktop.webp.asset.json";
import splashD720 from "@/assets/optimized/splash-desktop-720.webp.asset.json";
import splashD480 from "@/assets/optimized/splash-desktop-480.webp.asset.json";
import battleHigh from "@/assets/landscape/battle-forest.webp.asset.json";
import battle720 from "@/assets/optimized/battle-forest-720.webp.asset.json";
import battle480 from "@/assets/optimized/battle-forest-480.webp.asset.json";
import profileHigh from "@/assets/profile/profile-bg.webp.asset.json";
import profile720 from "@/assets/optimized/profile-bg-720.webp.asset.json";
import profile480 from "@/assets/optimized/profile-bg-480.webp.asset.json";
import templeHigh from "@/assets/temple/sacred-temple.png.asset.json";
import temple720 from "@/assets/optimized/sacred-temple-720.webp.asset.json";
import temple480 from "@/assets/optimized/sacred-temple-480.webp.asset.json";
import arenaHigh from "@/assets/arena/arena-coliseum.webp.asset.json";
import arena720 from "@/assets/optimized/arena-coliseum-720.webp.asset.json";
import arena480 from "@/assets/optimized/arena-coliseum-480.webp.asset.json";
import guildHigh from "@/assets/landscape/guild-scene.webp.asset.json";
import guild720 from "@/assets/optimized/guild-scene-720.webp.asset.json";
import guild480 from "@/assets/optimized/guild-scene-480.webp.asset.json";
import towerHigh from "@/assets/landscape/tower-scene.webp.asset.json";
import tower720 from "@/assets/optimized/tower-scene-720.webp.asset.json";
import tower480 from "@/assets/optimized/tower-scene-480.webp.asset.json";
import summonHigh from "@/assets/landscape/summon-portrait.webp.asset.json";
import summon720 from "@/assets/optimized/summon-portrait-720.webp.asset.json";
import summon480 from "@/assets/optimized/summon-portrait-480.webp.asset.json";
import fortuneHigh from "@/assets/fortune/bg.webp.asset.json";
import fortune720 from "@/assets/optimized/fortune-bg-720.webp.asset.json";
import fortune480 from "@/assets/optimized/fortune-bg-480.webp.asset.json";
import marketHigh from "@/assets/market/marketplace.webp.asset.json";
import market720 from "@/assets/optimized/marketplace-720.webp.asset.json";
import market480 from "@/assets/optimized/marketplace-480.webp.asset.json";
import journalHigh from "@/assets/missions/journal.webp.asset.json";
import journal720 from "@/assets/optimized/mission-journal-720.webp.asset.json";
import journal480 from "@/assets/optimized/mission-journal-480.webp.asset.json";
import vaultHigh from "@/assets/inventory/vault-aaa.webp.asset.json";
import vault720 from "@/assets/optimized/vault-aaa-720.webp.asset.json";
import vault480 from "@/assets/optimized/vault-aaa-480.webp.asset.json";
import { getGraphicsCapabilities, type GraphicsCapabilities, type SceneResolutionTier } from "./graphics";

export type ResponsiveSceneKey =
  | "home-vertical"
  | "splash-vertical"
  | "splash-desktop"
  | "battle-forest"
  | "profile-bg"
  | "sacred-temple"
  | "arena-coliseum"
  | "guild-scene"
  | "tower-scene"
  | "summon-portrait"
  | "fortune-bg"
  | "marketplace"
  | "mission-journal"
  | "inventory-vault";

const SCENE_VARIANTS: Record<ResponsiveSceneKey, Record<SceneResolutionTier, string>> = {
  "home-vertical": { low: home480.url, medium: home720.url, high: homeHigh.url },
  "splash-vertical": { low: splashV480.url, medium: splashV720.url, high: splashVHigh.url },
  "splash-desktop": { low: splashD480.url, medium: splashD720.url, high: splashDHigh.url },
  "battle-forest": { low: battle480.url, medium: battle720.url, high: battleHigh.url },
  "profile-bg": { low: profile480.url, medium: profile720.url, high: profileHigh.url },
  "sacred-temple": { low: temple480.url, medium: temple720.url, high: templeHigh.url },
  "arena-coliseum": { low: arena480.url, medium: arena720.url, high: arenaHigh.url },
  "guild-scene": { low: guild480.url, medium: guild720.url, high: guildHigh.url },
  "tower-scene": { low: tower480.url, medium: tower720.url, high: towerHigh.url },
  "summon-portrait": { low: summon480.url, medium: summon720.url, high: summonHigh.url },
  "fortune-bg": { low: fortune480.url, medium: fortune720.url, high: fortuneHigh.url },
  "marketplace": { low: market480.url, medium: market720.url, high: marketHigh.url },
  "mission-journal": { low: journal480.url, medium: journal720.url, high: journalHigh.url },
  "inventory-vault": { low: vault480.url, medium: vault720.url, high: vaultHigh.url },
};

/** Returns the exact scene asset URL matching the current quality / Data Saver tier. */
export function sceneUrl(key: ResponsiveSceneKey, caps?: Pick<GraphicsCapabilities, "sceneTier">): string {
  const tier = (caps ?? getGraphicsCapabilities()).sceneTier;
  return SCENE_VARIANTS[key][tier];
}

export function scenePreviewUrl(key: ResponsiveSceneKey): string {
  return SCENE_VARIANTS[key].low;
}

/** Builds a srcset capped at the active quality ceiling so low/medium never fetch high-res files. */
export function sceneSrcSet(key: ResponsiveSceneKey, caps?: Pick<GraphicsCapabilities, "sceneTier">): string {
  const tier = (caps ?? getGraphicsCapabilities()).sceneTier;
  const v = SCENE_VARIANTS[key];
  if (tier === "low") return `${v.low} 480w`;
  if (tier === "medium") return `${v.low} 480w, ${v.medium} 720w`;
  return `${v.low} 480w, ${v.medium} 720w, ${v.high} 1080w`;
}