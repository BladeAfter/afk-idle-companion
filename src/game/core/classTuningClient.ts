import { useEffect, useSyncExternalStore } from "react";
import { readPublicCombatTuning } from "@/lib/combat-admin.functions";
import type { CombatTuning } from "./classCatalog";

const empty: CombatTuning = {};
let snapshot = empty;
let loading: Promise<void> | undefined;
const subscribers = new Set<() => void>();
const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => { subscribers.delete(notify); };
};

export const currentClassTuning = () => snapshot;
export function publishClassTuning(value: CombatTuning) {
  if (!value.growth && !value.balance && !value.units && snapshot === empty) return;
  snapshot = value;
  subscribers.forEach((notify) => notify());
}

export function useClassTuning() {
  const value = useSyncExternalStore(subscribe, currentClassTuning, () => empty);
  useEffect(() => {
    loading ??= readPublicCombatTuning()
      .then(publishClassTuning)
      .catch(() => { loading = undefined; });
  }, []);
  return value;
}
