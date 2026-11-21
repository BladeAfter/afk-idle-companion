/** Shared elemental rules — used by both the battle engine and the UI. Tune values here. */
export type ElementId = "fire" | "ice" | "nature" | "lightning" | "dark" | "light";

export const ELEMENTS: Record<ElementId, { name: string; strongVs: ElementId }> = {
  fire: { name: "Fogo", strongVs: "ice" },
  ice: { name: "Gelo", strongVs: "nature" },
  nature: { name: "Natureza", strongVs: "lightning" },
  lightning: { name: "Raio", strongVs: "fire" },
  light: { name: "Luz", strongVs: "dark" },
  dark: { name: "Trevas", strongVs: "light" },
};
export const ELEMENT_ORDER: ElementId[] = ["fire", "ice", "nature", "lightning", "light", "dark"];
export const ADVANTAGE_MULT = 1.25;
export const RESIST_MULT = 0.8;

/** Maps the hero's flavour magic (e.g. "Anti-Magic", "Water") to one of the six combat elements. */
export function toElement(raw: string): ElementId {
  const e = raw.toLowerCase();
  if (e.includes("lightning") || e.includes("sword") || e.includes("slash")) return "lightning";
  if (e.includes("fire")) return "fire";
  if (e.includes("water") || e.includes("ice")) return "ice";
  if (e.includes("light") || e.includes("time") || e.includes("mirror")) return "light";
  if (e.includes("wind") || e.includes("tree") || e.includes("briar") || e.includes("forest") || e.includes("earth") || e.includes("recomb")) return "nature";
  return "dark"; // anti-magic, dark, shadow, trap, thread, spatial, arcane
}

export function weakTo(el: ElementId): ElementId {
  return ELEMENT_ORDER.find((k) => ELEMENTS[k].strongVs === el)!;
}

/** Damage multiplier for attacker element vs target element. Light and Dark both get advantage on each other. */
export function elementMultiplier(att: ElementId, def: ElementId): { mult: number; tag?: "advantage" | "resist" } {
  if (ELEMENTS[att].strongVs === def) return { mult: ADVANTAGE_MULT, tag: "advantage" };
  if (ELEMENTS[def].strongVs === att && att !== "light" && att !== "dark") return { mult: RESIST_MULT, tag: "resist" };
  return { mult: 1 };
}
