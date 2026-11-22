import { TOWER_WORLDS } from "@/game/core/scenes";

/** Per-world battle atmosphere: lighting colour pair + particle behaviour, styled in styles.css. */
export interface WorldAmbience {
  /** CSS suffix used by .battle-ambience.is-<kind>. */
  kind: string;
  /** Particle animation: fall | rise | drift | twinkle. */
  motion: "fall" | "rise" | "drift" | "twinkle";
  count: number;
}

/** Order matches TOWER_WORLDS in core/scenes.ts. */
export const WORLD_AMBIENCE: WorldAmbience[] = [
  { kind: "forest", motion: "fall", count: 16 },
  { kind: "vulcan", motion: "rise", count: 18 },
  { kind: "glacial", motion: "fall", count: 20 },
  { kind: "shadow", motion: "drift", count: 14 },
  { kind: "celestial", motion: "rise", count: 16 },
  { kind: "desert", motion: "drift", count: 18 },
  { kind: "abyss", motion: "rise", count: 14 },
  { kind: "dragon", motion: "rise", count: 20 },
  { kind: "astral", motion: "twinkle", count: 22 },
];

/** Ambience of the world a floor belongs to (environment changes every 10 floors). */
export const worldAmbience = (floor: number) =>
  WORLD_AMBIENCE[Math.floor((Math.max(1, floor) - 1) / 10) % WORLD_AMBIENCE.length]!;

/** World name + ambience pair used by the tower screens. */
export const towerAtmosphere = (floor: number) => ({
  world: TOWER_WORLDS[Math.floor((Math.max(1, floor) - 1) / 10) % TOWER_WORLDS.length]!,
  ambience: worldAmbience(floor),
});
