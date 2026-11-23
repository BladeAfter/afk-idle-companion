export interface ResonanceState {
  heroIds: string[];
  /** Snapshot of the team whose permanent highest level supplies the resonance. */
  teamIds: string[];
}

export const emptyResonance = (): ResonanceState => ({ heroIds: [], teamIds: [] });

const unique = (ids: string[]) => [...new Set(ids)];

/** Keeps only registered heroes and removes duplicates. Resonance has no slot limit or cost. */
export function normalizeResonance(value: Partial<ResonanceState> | null | undefined, validIds: ReadonlySet<string>): ResonanceState {
  const clean = (ids: unknown, limit: number) => Array.isArray(ids)
    ? unique(ids.filter((id): id is string => typeof id === "string" && validIds.has(id))).slice(0, limit)
    : [];
  const teamIds = clean(value?.teamIds, 5);
  return { heroIds: clean(value?.heroIds, validIds.size), teamIds };
}

/** Uses the saved formation; without one, the five highest permanent levels form the reference team. */
export function resonanceTeam(heroLevels: Record<string, number>, formation: (string | null)[], allHeroIds: string[]): string[] {
  const valid = new Set(allHeroIds);
  const formed = unique(formation.filter((id): id is string => typeof id === "string" && valid.has(id))).slice(0, 5);
  if (formed.length) return formed;
  return allHeroIds
    .map((id, index) => ({ id, index, level: Math.max(1, heroLevels[id] ?? 1) }))
    .sort((a, b) => b.level - a.level || a.index - b.index)
    .slice(0, 5)
    .map(({ id }) => id);
}

export function resonanceReferenceLevel(resonance: ResonanceState, heroLevels: Record<string, number>): number {
  return resonance.teamIds.reduce((highest, id) => Math.max(highest, Math.max(1, heroLevels[id] ?? 1)), 1);
}

/** Resonance can only raise the temporary level; the permanent level is never written here. */
export function effectiveHeroLevel(heroId: string, resonance: ResonanceState, heroLevels: Record<string, number>): number {
  const permanent = Math.max(1, heroLevels[heroId] ?? 1);
  return resonance.heroIds.includes(heroId) ? Math.max(permanent, resonanceReferenceLevel(resonance, heroLevels)) : permanent;
}
