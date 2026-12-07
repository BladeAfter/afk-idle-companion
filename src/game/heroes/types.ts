export type Rarity = "n" | "r" | "sr" | "ssr" | "ur" | "lr";
export type HeroClass = "Warrior" | "Mage" | "Support" | "Fighter" | "Assassin" | "Tank" | "Healer" | "Controller" | "Ranger";
export type AnimState = "idle" | "attack" | "skill" | "ultimate" | "hit" | "victory" | "defeat";
export const ANIM_STATES: AnimState[] = ["idle", "attack", "skill", "ultimate", "hit", "victory", "defeat"];

export interface Skill { name: string; kind: "basic" | "skill" | "ultimate"; description: string }
export interface AnimationConfig {
  /** Asset per state; null = not produced yet (no fake animation). */
  states: Record<AnimState, string | null>;
}
export interface HeroDef {
  sourceId?: number;
  combatRig?: string;
  specialId?: string | null;
  id: string;
  universe: string; // "black-clover", later "naruto", "bleach"...
  name: string;
  /** Base rarity when obtained; current rarity comes from ascension (core/rarity.ts). */
  rarity: Rarity;
  element: string;
  class: HeroClass;
  /** Existing equipment restrictions are preserved when a legacy class is reclassified. */
  gearClass?: HeroClass;
  boss?: boolean;
  bossProfile?: import("@/game/core/bossRules").BossProfile;
  elite?: boolean;
  stars: number;
  level: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  skills: Skill[];
  portraitAsset: string;
  /** Full-body character illustration preserved for profile showcase and full-figure views. */
  full_body_image?: string;
  /** Dedicated close-up WebP face-and-shoulders portrait for circular player avatars. */
  portrait_image?: string;
  /** Premium framed illustration used only on the hero details screen. */
  showcaseAsset?: string;
  /** Clean, uncropped full-body art for the single-summon reveal; falls back to battleAsset. */
  summonAsset?: string;
  /** Transparent battle sprite; null until a cut-out asset exists. */
  battleAsset: string | null;
  animationConfig: AnimationConfig;
  /** Player skill levels; battle damage multipliers derive from these. */
  skillLevels?: { skill: number; ultimate: number };
  /** Server-generated PvE traits; never accepted from a player save. */
  enemyTraits?: import("@/game/core/difficulty").EnemyCombatTraits;
}

export const power = (h: Pick<HeroDef, "maxHp" | "attack" | "defense" | "speed">) =>
  Math.round(h.maxHp * 0.1 + h.attack * 2 + h.defense * 1.5 + h.speed * 3);
