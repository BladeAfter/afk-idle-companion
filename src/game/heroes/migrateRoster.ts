import aliases from "./legacyAliases.json";
export const rosterId = (id: string) => (aliases as Record<string, string>)[id] ?? id;
/** Re-key collection progress without touching currencies or server contracts. */
export function migrateRoster<T extends object>(save: T): T {
  const next = { ...save } as Record<string, unknown>;
  if (!("heroOwnership" in next)) { next["heroOwnership"] = "legacy"; next["tutorial"] = null; }
  for (const key of [
    "heroLevels",
    "equip",
    "skills",
    "shards",
    "ascend",
    "starAscend",
    "calculatedStats",
    "gearOn",
  ]) {
    const source = next[key];
    if (!source || typeof source !== "object") continue;
    const out: Record<string, unknown> = {};
    for (const [id, value] of Object.entries(source)) {
      const target = rosterId(id),
        previous = out[target];
      out[target] =
        typeof value === "number" && typeof previous === "number"
          ? key === "shards"
            ? previous + value
            : Math.max(previous, value)
          : (previous ?? value);
    }
    next[key] = out;
  }
  const resonance = next["resonance"] as { anchors?: string[]; slots?: unknown[] } | undefined;
  if (resonance)
    next["resonance"] = JSON.parse(JSON.stringify(resonance), (_key, value: unknown) =>
      typeof value === "string" ? rosterId(value) : value,
    );
  return next as T;
}
