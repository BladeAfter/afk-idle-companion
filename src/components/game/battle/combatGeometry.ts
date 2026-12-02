export type Point = { x: number; y: number };
export type Field = { width: number; height: number };
export type ActorGeometry = { feet: Point; height: number; flying?: boolean };

/** All rendering coordinates are CSS pixels within the actual arena, never the viewport. */
export function actorGeometry(field: HTMLElement, id: string): ActorGeometry | null {
  const unit = Array.from(field.querySelectorAll<HTMLElement>("[data-combat-unit]")).find(
    (node) => node.dataset["combatUnit"] === id,
  );
  if (!unit) return null;
  const arena = field.getBoundingClientRect(),
    box = unit.getBoundingClientRect();
  return {
    feet: { x: box.left + box.width / 2 - arena.left, y: box.bottom - arena.top },
    height: box.height,
    flying: unit.querySelector("[data-flying=true]") !== null,
  };
}
export function torso(actor: ActorGeometry): Point {
  return { x: actor.feet.x, y: actor.feet.y - actor.height * (0.55 + (actor.flying ? 0.11 : 0)) };
}
export function palm(actor: ActorGeometry, direction: number): Point {
  const point = torso(actor);
  return { x: point.x + direction * actor.height * 0.22, y: point.y };
}
export function percent(point: Point, field: Field): Point {
  return {
    x: (point.x / Math.max(1, field.width)) * 100,
    y: (point.y / Math.max(1, field.height)) * 100,
  };
}
export function meleeApproach(attacker: ActorGeometry, target: ActorGeometry, field: Field): Point {
  const direction = target.feet.x >= attacker.feet.x ? 1 : -1;
  const gap = (attacker.height + target.height) * 0.42;
  const margin = attacker.height * 0.55;
  return {
    x: Math.max(margin, Math.min(field.width - margin, target.feet.x - direction * gap)),
    y: Math.max(attacker.height, Math.min(field.height - attacker.height * 0.05, target.feet.y)),
  };
}
export function effectSize(actorHeight: number, field: Field, big = false): number {
  return Math.min(Math.min(field.width, field.height) * 0.48, actorHeight * (big ? 1.7 : 1.05));
}
