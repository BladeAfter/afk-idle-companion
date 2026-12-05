import type { HeroDef } from "@/game/heroes";
import { officialClass } from "@/game/core/classCatalog";

/** Slot positions in % of the arena (feet point). Slots 0-1 front line, 2-4 back line. Enemies mirror on X. */
const ALLY_SLOTS: [number, number][] = [
  [39, 64],
  [39, 82],
  [25, 55],
  [25, 73],
  [25, 91],
];
/** Portrait feet rows (% of arena height): front 0-1, back 2-4. */
const PORTRAIT_Y = [60, 74, 54, 68, 82];
export function slotPos(side: "ally" | "enemy", slot: number, layout:"landscape"|"portrait"="landscape") {
  const [x, y] = ALLY_SLOTS[slot] ?? ALLY_SLOTS[2]!;
  if (layout === "portrait") {
    // Portrait: a compact, grounded formation in the lower-middle of the arena (front line ahead, back line behind).
    const py = PORTRAIT_Y[slot] ?? PORTRAIT_Y[2]!;
    const column = slot < 2 ? 37 : 20;
    return { x: side === "ally" ? column : 100 - column, y: py };
  }
  return { x: side === "ally" ? x : 100 - x, y };
}
/** Perspective: units further back (smaller y) are drawn smaller. */
export const depthScale = (y: number) => 0.88 + ((Math.max(55, Math.min(91, y)) - 55) / 36) * 0.2;

export const isMelee = (h: HeroDef) => ["Warrior", "Assassin", "Tank"].includes(officialClass(h));

/** Element → VFX colour token. Every hero carries its own element, so new collections plug in here. */
export function fxColor(element: string): string {
  const e = element.toLowerCase();
  if (e.includes("anti")) return "var(--fx-antimagic)";
  if (e.includes("wind")) return "var(--fx-wind)";
  if (e.includes("water")) return "var(--fx-water)";
  if (e.includes("fire")) return "var(--fx-fire)";
  if (e.includes("light") && e.includes("ning")) return "var(--fx-lightning)";
  if (e.includes("dark") || e.includes("trap") || e.includes("thread")) return "var(--fx-dark)";
  if (e.includes("light") || e.includes("time") || e.includes("mirror")) return "var(--fx-light)";
  if (e.includes("tree") || e.includes("briar")) return "var(--fx-nature)";
  return "var(--fx-arcane)";
}

const fxImgs = import.meta.glob("@/assets/battle/fx/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const fxImg = (n: string) => Object.entries(fxImgs).find(([k]) => k.endsWith(`/${n}.webp`))?.[1] ?? "";

/** Element → special-attack effect sprite (magic bursts, projectiles). */
export function elementFx(element: string): string {
  const e = element.toLowerCase();
  if (e.includes("anti")) return fxImg("antimagic");
  if (e.includes("wind")) return fxImg("wind");
  if (e.includes("water")) return fxImg("water");
  if (e.includes("fire")) return fxImg("fire");
  if (e.includes("light") && e.includes("ning")) return fxImg("lightning");
  if (e.includes("dark") || e.includes("trap") || e.includes("thread")) return fxImg("dark");
  if (e.includes("tree") || e.includes("briar")) return fxImg("nature");
  if (e.includes("light") || e.includes("time") || e.includes("mirror") || e.includes("star")) return fxImg("light");
  return fxImg("dark");
}
/** Sword/blade swing sprite for melee hits. */
export const slashFx = (element: string) => fxImg(element.toLowerCase().includes("anti") ? "antimagic" : "slash");
