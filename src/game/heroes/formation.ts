import { rosterId } from "./migrateRoster";
/** 5v5 formation: slots 0-1 front line, 2-4 back line. */
export type Formation = (string | null)[];
export const FRONT_SLOTS = [0, 1];
export const BACK_SLOTS = [2, 3, 4];
export const emptyFormation = (): Formation => [null, null, null, null, null];

export function placeHero(f: Formation, slot: number, heroId: string): Formation {
  if (slot < 0 || slot > 4) return f;
  const next = f.map((id) => (id === heroId ? null : id)); // a hero can only be in one slot
  next[slot] = heroId;
  return next;
}
export const removeHero = (f: Formation, slot: number): Formation => f.map((id, i) => (i === slot ? null : id));

const KEY = "idle-rpg:formation:v1";
export function loadFormation(): Formation {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(v) && v.length === 5) return v.map(id => typeof id === "string" ? rosterId(id) : null);
  } catch { /* ignore */ }
  return emptyFormation();
}
export const saveFormation = (f: Formation) => localStorage.setItem(KEY, JSON.stringify(f));
