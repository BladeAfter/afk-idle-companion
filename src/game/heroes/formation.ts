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
let cloudMode = false;
let cached: Formation | null = null;
const listeners = new Set<(f: Formation) => void>();

function normalizeFormation(v: unknown): Formation {
  if (Array.isArray(v) && v.length === 5) {
    return v.map((id) => (typeof id === "string" ? rosterId(id) : null));
  }
  return emptyFormation();
}

/** Inside Telegram, formation lives in the cloud save rather than localStorage. */
export function setFormationCloudMode(enabled: boolean) {
  cloudMode = enabled;
  if (enabled && typeof window !== "undefined") {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  }
}

/** Applies a formation restored from the cloud without triggering a new save write. */
export function hydrateFormation(f: unknown) {
  cached = normalizeFormation(f);
  if (!cloudMode && typeof window !== "undefined") {
    try { localStorage.setItem(KEY, JSON.stringify(cached)); } catch { /* ignore */ }
  }
}

export function onFormationChange(fn: (f: Formation) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function loadFormation(): Formation {
  if (cached) return [...cached];
  if (cloudMode || typeof window === "undefined") return emptyFormation();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(v) && v.length === 5) return normalizeFormation(v);
  } catch { /* ignore */ }
  return emptyFormation();
}
export function saveFormation(f: Formation) {
  const normalized = normalizeFormation(f);
  cached = normalized;
  if (!cloudMode && typeof window !== "undefined") {
    try { localStorage.setItem(KEY, JSON.stringify(normalized)); } catch { /* ignore */ }
  }
  listeners.forEach((fn) => fn(normalized));
}
