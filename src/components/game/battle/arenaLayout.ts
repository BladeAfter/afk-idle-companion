import type { HeroDef } from "@/game/heroes";

/** Slot positions in % of the arena (feet point). Slots 0-1 front line, 2-4 back line. Enemies mirror on X. */
const ALLY_SLOTS: [number, number][] = [[33, 55], [31, 72], [14, 47], [11, 62], [16, 77]];
export function slotPos(side: "ally" | "enemy", slot: number) {
  const [x, y] = ALLY_SLOTS[slot] ?? [20, 70];
  return { x: side === "ally" ? x : 100 - x, y };
}
/** Perspective: units further back (smaller y) are drawn smaller. */
export const depthScale = (y: number) => 0.78 + ((y - 50) / 40) * 0.32;

export const isMelee = (h: HeroDef) => h.class === "Warrior" || h.class === "Fighter" || h.class === "Assassin" || h.class === "Tank";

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
