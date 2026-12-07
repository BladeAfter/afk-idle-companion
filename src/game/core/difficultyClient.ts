import { useEffect, useSyncExternalStore } from "react";
import { readPublicPveDifficulty } from "@/lib/difficulty.functions";
import { DEFAULT_PVE_DIFFICULTY, type PveDifficultyConfig } from "./difficulty";

let snapshot = DEFAULT_PVE_DIFFICULTY;
let loading: Promise<void> | undefined;
const subscribers = new Set<() => void>();
const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => { subscribers.delete(notify); };
};
export const currentPveDifficulty = () => snapshot;
export function publishPveDifficulty(value: PveDifficultyConfig) {
  snapshot = value;
  subscribers.forEach(notify => notify());
}
export function usePveDifficulty() {
  const value = useSyncExternalStore(subscribe, currentPveDifficulty, () => DEFAULT_PVE_DIFFICULTY);
  useEffect(() => {
    loading ??= readPublicPveDifficulty().then(publishPveDifficulty).catch(() => { loading = undefined; });
  }, []);
  return value;
}
